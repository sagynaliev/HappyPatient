"""Rebuild the exam report without dropping code, using readable 12 pt content.
Run with Python containing python-docx, ReportLab, Pillow and pypdf.
"""
from __future__ import annotations
import json,re,subprocess,hashlib,shutil,os
from functools import lru_cache
from pathlib import Path
from xml.sax.saxutils import escape,quoteattr
from urllib.parse import quote,unquote
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from PIL import Image as PILImage
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Paragraph,PageBreak,Spacer,Image,Table,TableStyle,Preformatted,KeepTogether,CondPageBreak
BASE=Path(__file__).resolve().parents[1]
ROOT=BASE.parents[1]
SOURCE=BASE/'final-report.md'
EXPORT=BASE/'export'
PDF_OUT=EXPORT/'HappyPatient-final-exam-draft.pdf'
DOCX_OUT=EXPORT/'HappyPatient-final-exam-draft.docx'
CLOCK='ef77c13bf1f723a42e4a9faf29fe408dd32e2258'
BASELINE='1027739402ceb9d98d85d2c0a23445e6a52f7899'
FIGURES={
 'flowchart TB':('architecture/rendered/03-system-architecture-print.png','Figure 3.1 System architecture'),
 'flowchart LR':('architecture/rendered/03-app-components-print.png','Figure 3.2 Application layers'),
 'sequenceDiagram':('architecture/rendered/03-booking-flow-print.png','Figure 3.3 Booking and check-in sequence'),
 'erDiagram':('architecture/rendered/04-core-er-readable.png','Figure 4.1 Selected core ER relationships'),
}
PANELS=[('User domain','04-er-user-domain.png'),('Scheduling domain','04-er-scheduling-domain.png'),('Clinical domain','04-er-clinical-domain.png'),('Pricing and reference domain','04-er-pricing-reference-domain.png'),('Visit treatment domain','04-er-visit-treatment-domain.png')]
TOKEN=re.compile(r'(!?\[[^\]]*\]\([^\n)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)')

def parse_markdown(text):
 lines=text.splitlines();i=0
 while i<len(lines):
  line=lines[i].strip()
  if not line or re.fullmatch(r'[-*_]{3,}',line):i+=1;continue
  if line.startswith('```'):
   lang=line[3:].strip();i+=1;buf=[]
   while i<len(lines) and not lines[i].strip().startswith('```'):buf.append(lines[i]);i+=1
   if i==len(lines):raise ValueError('Unclosed code fence')
   i+=1;yield ('fence',lang,'\n'.join(buf));continue
  if line.startswith('|'):
   rows=[]
   while i<len(lines) and lines[i].strip().startswith('|'):
    cells=[c.strip() for c in lines[i].strip().strip('|').split('|')]
    if not all(re.fullmatch(r':?-{3,}:?',c.replace(' ','')) for c in cells):rows.append(cells)
    i+=1
   yield ('table',rows);continue
  m=re.match(r'^(#{1,6})\s+(.+)$',line)
  if m:yield('heading',len(m[1]),m[2]);i+=1;continue
  if re.match(r'^[-*]\s+',line):yield('list',re.sub(r'^[-*]\s+','',line));i+=1;continue
  buf=[]
  while i<len(lines):
   nxt=lines[i].strip()
   if not nxt or nxt.startswith(('```','|','#')) or re.match(r'^[-*]\s+',nxt) or re.fullmatch(r'[-*_]{3,}',nxt):break
   buf.append(nxt.removeprefix('> ').removeprefix('>') + ('\n' if lines[i].endswith('  ') else ' '));i+=1
  if buf:yield('paragraph',''.join(buf).strip())
  else:i+=1

@lru_cache(None)
def public_target(target):
 target=target.strip('<>')
 if target.startswith(('https://','http://','mailto:')):return target
 if target.startswith('#'):return ''
 path,_,frag=target.partition('#')
 p=(BASE/unquote(path)).resolve()
 try:rel=p.relative_to(ROOT).as_posix()
 except ValueError:return ''
 # Pin already-published source; do not fabricate URLs for uncommitted supporting files.
 sha=CLOCK
 status=subprocess.run(['git','cat-file','-e',f'{sha}:{rel}'],cwd=ROOT,capture_output=True)
 if status.returncode:return ''
 # Existing source references used baseline line numbers. Keep those against their actual source revision.
 if frag and rel.startswith(('backend/','frontend/')):sha=BASELINE
 return f'https://github.com/sagynaliev/HappyPatient/blob/{sha}/{quote(rel,safe="/")}' + ('#'+frag if frag else '')

def plain(s):
 return re.sub(r'[*`]', '',s)

def pdf_inline(s):
 out=[];pos=0
 for m in TOKEN.finditer(s):
  out.append(escape(s[pos:m.start()]));t=m[0]
  if t.startswith('!['):out.append(escape(re.match(r'!\[(.*?)\]',t)[1]))
  elif t.startswith('['):
   q=re.fullmatch(r'\[([^]]*)\]\(([^)]+)\)',t);label,url=q.groups();target=public_target(url)
   out.append(f'<link href={quoteattr(target)} color="#174b70"><u>{pdf_inline(label)}</u></link>' if target else pdf_inline(label))
  elif t.startswith('**'):out.append('<b>'+pdf_inline(t[2:-2])+'</b>')
  elif t.startswith('`'):out.append(escape(t[1:-1]))
  else:out.append('<i>'+pdf_inline(t[1:-1])+'</i>')
  pos=m.end()
 out.append(escape(s[pos:]));return ''.join(out).replace('\n','<br/>' )

def image_path(s):
 m=re.fullmatch(r'!\[[^]]*\]\(([^)]+)\)',s.strip())
 if not m:return None
 p=(BASE/unquote(m[1])).resolve()
 if not p.is_file():raise FileNotFoundError(p)
 return p

def fit(p,w,h):
 with PILImage.open(p) as im:iw,ih=im.size
 k=min(w/iw,h/ih);return iw*k,ih*k

def image_width(p):
 with PILImage.open(p) as im:w,h=im.size
 return 220 if h>w*1.5 else 495

def diagram_blocks(lang,code):
 first=code.strip().splitlines()[0] if code.strip() else ''
 if first not in FIGURES:raise ValueError('Unmapped Mermaid diagram: '+first)
 path,caption=FIGURES[first]
 yield BASE/path,caption
 if first=='erDiagram':
  for title,p in PANELS:yield BASE/'architecture/rendered'/p,title

def docx_inline(p,text):
 pos=0
 for m in TOKEN.finditer(text):
  if m.start()>pos:p.add_run(text[pos:m.start()])
  t=m[0]
  if t.startswith('['):
   q=re.fullmatch(r'\[([^]]*)\]\(([^)]+)\)',t);label,url=q.groups();url=public_target(url)
   if url:
    rid=p.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
    h=OxmlElement('w:hyperlink');h.set(qn('r:id'),rid);r=OxmlElement('w:r');pr=OxmlElement('w:rPr')
    for tag,attrs in [('w:rFonts',{'w:ascii':'Times New Roman','w:hAnsi':'Times New Roman'}),('w:sz',{'w:val':'24'}),('w:color',{'w:val':'174B70'}),('w:u',{'w:val':'single'})]:
     e=OxmlElement(tag)
     for a,v in attrs.items():e.set(qn(a),v)
     pr.append(e)
    r.append(pr);tx=OxmlElement('w:t');tx.text=plain(label);r.append(tx);h.append(r);p._p.append(h)
   else:p.add_run(plain(label))
  elif t.startswith('**'):p.add_run(t[2:-2]).bold=True
  elif t.startswith('`'):p.add_run(t[1:-1])
  elif t.startswith('*'):
   start_run=len(p.runs);docx_inline(p,t[1:-1])
   for run in p.runs[start_run:]:run.italic=True
  pos=m.end()
 if pos<len(text):p.add_run(text[pos:])


def build_docx(blocks):
 doc=Document();sec=doc.sections[0];sec.page_width=Inches(8.27);sec.page_height=Inches(11.69)
 sec.left_margin=sec.right_margin=Inches(.7);sec.top_margin=Inches(.65);sec.bottom_margin=Inches(.65)
 for name in ['Normal','List Bullet','Caption','No Spacing']:
  st=doc.styles[name];st.font.name='Times New Roman';st.font.size=Pt(12);st.font.color.rgb=RGBColor(0,0,0);st.paragraph_format.line_spacing=1;st.paragraph_format.space_after=Pt(5)
 for name,size in [('Title',24),('Heading 1',18),('Heading 2',15),('Heading 3',13),('Heading 4',12)]:
  st=doc.styles[name];st.font.name='Times New Roman';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0);st.font.bold=True;st.paragraph_format.keep_with_next=True
 footer=sec.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
 footer.add_run('HappyPatient | ')
 fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)
 for run in footer.runs:run.font.size=Pt(10)
 def para(text='',style=None):
  p=doc.add_paragraph(style=style);docx_inline(p,text);return p
 def picture(p,caption=''):
  w,h=fit(p,min(image_width(p),495),560)
  q=doc.add_paragraph();q.alignment=WD_ALIGN_PARAGRAPH.CENTER;q.paragraph_format.keep_with_next=bool(caption)
  q.add_run().add_picture(str(p),width=Inches(w/72),height=Inches(h/72))
  if caption:para(caption,'Caption')
 current_task=''
 for block in blocks:
  kind=block[0]
  if kind=='heading':
   level,text=block[1:]
   q=para(text,'Title' if level==1 else f'Heading {min(level-1,4)}')
   if level==2 or text.startswith(('3.2 Application layers','3.4 Booking, check-in','6.4 Local setup','6.7 Verification commands')):q.paragraph_format.page_break_before=True
  elif kind in ['paragraph','list']:
   if block[1].startswith(('**Patient task','**Doctor task','**Doctor/Manager','**Manager task','**Front Desk task')):
    current_task=plain(block[1]);continue
   p=image_path(block[1])
   if p:picture(p)
   else:
    q=para(block[1],'List Bullet' if kind=='list' else None)
    if block[1].startswith(('**Patient task','**Doctor task','**Doctor/Manager','**Manager task','**Front Desk task')):q.paragraph_format.keep_with_next=True
  elif kind=='table':
   rows=block[1]
   if not rows:continue
   heads=rows[0];cols=len(heads)
   if any(image_path(v) for row in rows[1:] for v in row):
    for row in rows[1:]:
     label=' | '.join(f'{heads[i]}: {plain(v)}' for i,v in enumerate(row) if not image_path(v))
     for v in row:
      p=image_path(v)
      if p:picture(p,(current_task+' | ' if current_task else '')+label)
   elif cols>=4:
    for row in rows[1:]:
     start=len(doc.paragraphs)
     p=para(plain(row[0]),'Heading 4')
     for h,v in zip(heads[1:],row[1:]):
      if v:para('**'+h+':** '+v)
     for q in doc.paragraphs[start:-1]:q.paragraph_format.keep_with_next=True
   else:
    t=doc.add_table(rows=0,cols=cols);t.style='Table Grid';t.autofit=False
    weights=[.32,.68] if cols==2 else [.23,.47,.30]
    for rowidx,row in enumerate(rows):
     cells=t.add_row().cells
     cells[0]._tc.getparent().get_or_add_trPr().append(OxmlElement('w:cantSplit'))
     for i,c in enumerate(cells):
      c.width=Inches(6.87*weights[i]);docx_inline(c.paragraphs[0],row[i] if i<len(row) else '')
      for run in c.paragraphs[0].runs:run.font.size=Pt(12);run.bold=rowidx==0
     if rowidx==0:
      repeat=OxmlElement('w:tblHeader');cells[0]._tc.getparent().get_or_add_trPr().append(repeat)
  elif kind=='fence':
   lang,code=block[1:]
   if lang=='mermaid':
    for p,caption in diagram_blocks(lang,code):
     if caption in [x[0] for x in PANELS]:doc.add_page_break()
     picture(p,caption)
   else:
    # Ordinary code must survive export, including whitespace and every command.
    for line in code.splitlines():
     q=doc.add_paragraph(style='No Spacing');q.paragraph_format.left_indent=Inches(.12)
     q.add_run(line or ' ').font.size=Pt(12)
    para()
 doc.core_properties.title='HappyPatient Final Examination Report';doc.core_properties.author='HappyPatient team';doc.core_properties.subject='SOE 202 Project 1 Practice group 02-P'
 # Remove inherited Word title rules and theme fonts from the formal report.
 for style in doc.styles:
  for edge in list(style.element.iter(qn('w:pBdr'))):edge.getparent().remove(edge)
 for name in ['Normal','List Bullet','Caption','No Spacing','Title','Heading 1','Heading 2','Heading 3','Heading 4']:
  fonts=doc.styles[name].element.get_or_add_rPr().find(qn('w:rFonts'))
  if fonts is not None:
   for attr in list(fonts.attrib):
    if attr.endswith('Theme'):del fonts.attrib[attr]
 for table in doc.tables:
  pr=table._tbl.tblPr
  borders=pr.find(qn('w:tblBorders'))
  if borders is None:borders=OxmlElement('w:tblBorders');pr.append(borders)
  for edge in ['top','left','bottom','right','insideH','insideV']:
   e=OxmlElement('w:'+edge)
   for attr,value in [('val','single'),('sz','4'),('color','D9D9D9')]:e.set(qn('w:'+attr),value)
   borders.append(e)
 doc.save(DOCX_OUT)

class ExamDoc(SimpleDocTemplate):
 def __init__(self,*a,**kw):super().__init__(*a,**kw);self.section_pages={}
 def afterFlowable(self,flow):
  if isinstance(flow,Paragraph) and getattr(flow,'_main_section',False):
   text=flow.getPlainText();self.section_pages[text]=self.page
   key='section-'+str(len(self.section_pages));self.canv.bookmarkPage(key);self.canv.addOutlineEntry(text,key,level=0,closed=False)

def register_fonts():
 base=Path(os.getenv('HAPPYPATIENT_FONT_DIR','/System/Library/Fonts/Supplemental'))
 for n,f in [('TNR','Times New Roman.ttf'),('TNR-Bold','Times New Roman Bold.ttf'),('TNR-Italic','Times New Roman Italic.ttf'),('TNR-BoldItalic','Times New Roman Bold Italic.ttf')]:pdfmetrics.registerFont(TTFont(n,str(base/f)))
 pdfmetrics.registerFontFamily('TNR',normal='TNR',bold='TNR-Bold',italic='TNR-Italic',boldItalic='TNR-BoldItalic')

def build_pdf(blocks):
 register_fonts();w=A4[0]-100
 body=ParagraphStyle('Body',fontName='TNR',fontSize=12,leading=12,spaceAfter=6,splitLongWords=True)
 styles={1:ParagraphStyle('Title',parent=body,fontName='TNR-Bold',fontSize=24,leading=28,spaceAfter=18),2:ParagraphStyle('Main',parent=body,fontName='TNR-Bold',fontSize=18,leading=21,spaceAfter=12,keepWithNext=True),3:ParagraphStyle('Sub',parent=body,fontName='TNR-Bold',fontSize=15,leading=18,spaceBefore=9,spaceAfter=7,keepWithNext=True),4:ParagraphStyle('Small',parent=body,fontName='TNR-Bold',fontSize=12,leading=14,spaceBefore=8,spaceAfter=5,keepWithNext=True)}
 cap=ParagraphStyle('Caption',parent=body,fontName='TNR-Italic',alignment=TA_CENTER,spaceAfter=12)
 code_style=ParagraphStyle('Code',parent=body,fontName='TNR',fontSize=12,leading=12,leftIndent=8,spaceAfter=0)
 story=[]
 def paragraph(s,style=body):return Paragraph(pdf_inline(s),style)
 def picture(p,caption=''):
  iw,ih=fit(p,min(image_width(p),w),555)
  pic=Image(str(p),width=iw,height=ih);pic.hAlign='CENTER'
  group=[pic]
  if caption:group.append(paragraph(caption,cap))
  else:group.append(Spacer(1,10))
  story.append(KeepTogether(group))
 current_task=''
 for block in blocks:
  kind=block[0]
  if kind=='heading':
   level,text=block[1:]
   if level==2 or text.startswith(('3.2 Application layers','3.4 Booking, check-in','6.4 Local setup','6.7 Verification commands')):story.append(PageBreak())
   q=paragraph(text,styles[min(level,4)]);q._main_section=level==2;story.append(q)
  elif kind in ['paragraph','list']:
   if block[1].startswith(('**Patient task','**Doctor task','**Doctor/Manager','**Manager task','**Front Desk task')):
    current_task=plain(block[1]);continue
   p=image_path(block[1])
   if p:picture(p)
   else:
    q=paragraph(('• ' if kind=='list' else '')+block[1])
    if block[1].startswith(('**Patient task','**Doctor task','**Doctor/Manager','**Manager task','**Front Desk task')):q.keepWithNext=True
    story.append(q)
  elif kind=='table':
   rows=block[1]
   if not rows:continue
   heads=rows[0];cols=len(heads)
   if any(image_path(v) for row in rows[1:] for v in row):
    for row in rows[1:]:
     label=' | '.join(f'{heads[i]}: {plain(v)}' for i,v in enumerate(row) if not image_path(v))
     for v in row:
      p=image_path(v)
      if p:picture(p,(current_task+' | ' if current_task else '')+label)
   elif cols>=4:
    for row in rows[1:]:
     group=[paragraph(row[0],styles[4])]
     for h,v in zip(heads[1:],row[1:]):
      if v:group.append(paragraph('**'+h+':** '+v))
     story.append(KeepTogether(group));story.append(Spacer(1,4))
   else:
    weights=[.32,.68] if cols==2 else [.23,.47,.30]
    data=[[paragraph(('**'+v+'**') if ri==0 else v) for v in row] for ri,row in enumerate(rows)]
    t=Table(data,colWidths=[w*x for x in weights],repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('GRID',(0,0),(-1,-1),.4,colors.HexColor('#b9c2cb')),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#eef2f5')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
    story.extend([t,Spacer(1,9)])
  elif kind=='fence':
   lang,code=block[1:]
   if lang=='mermaid':
    for p,caption in diagram_blocks(lang,code):
     if caption in [x[0] for x in PANELS]:story.append(PageBreak())
     picture(p,caption)
   else:
    story.append(Spacer(1,5))
    # Wrap using measured Times New Roman widths, without dropping any source text.
    for line in code.splitlines():
     chunks=[];remain=line
     while pdfmetrics.stringWidth(remain,'TNR',12)>w-20:
      n=len(remain)
      while n>1 and pdfmetrics.stringWidth(remain[:n],'TNR',12)>w-20:n-=1
      cut=remain.rfind(' ',0,n)
      if cut<max(1,n//2):cut=n
      chunks.append(remain[:cut]);remain=remain[cut:]
     chunks.append(remain)
     for linepart in chunks:story.append(Preformatted(linepart or ' ',code_style))
    story.append(Spacer(1,10))
 def footer(c,doc):
  c.saveState();c.setFont('TNR',10);c.setFillColor(colors.HexColor('#444444'));c.drawString(50,27,'HappyPatient | SOE 202 | 02-P');c.drawRightString(A4[0]-50,27,str(doc.page));c.restoreState()
 doc=ExamDoc(str(PDF_OUT),pagesize=A4,leftMargin=50,rightMargin=50,topMargin=43,bottomMargin=46,title='HappyPatient Final Examination Report',author='HappyPatient team')
 doc.build(story,onFirstPage=footer,onLaterPages=footer)
 return doc.section_pages

def validate(blocks,sections):
 reader=PdfReader(PDF_OUT);text='\n'.join(p.extract_text() or '' for p in reader.pages)
 d=Document(DOCX_OUT);dt='\n'.join([p.text for p in d.paragraphs]+[c.text for t in d.tables for row in t.rows for c in row.cells])
 for phrase in ['cp .env.example .env','docker compose up -d postgres','npm run db:generate','npm run dev','npm run typecheck','const booked','const specificity','P1','02-P']:
  if phrase not in text or phrase not in dt:raise AssertionError('Missing export text: '+phrase)
 if '<font' in text or '</font>' in text:raise AssertionError('Literal inline formatting markup')
 if PDF_OUT.stat().st_size>=20_000_000:raise AssertionError('PDF exceeds size limit')
 if len([k for k in sections if re.match(r'^[1-8]\. ',k)])!=8:raise AssertionError('Missing main section')
 assert all((p.extract_text() or '').strip() for p in reader.pages)
 links=[]
 for page in reader.pages:
  for a in page.get('/Annots',[]):
   action=a.get_object().get('/A',{})
   if action.get('/URI'):links.append(str(action['/URI']))
 assert all(u.startswith(('https://','http://','mailto:')) for u in links),links
 for required in ['https://youtu.be/oUaJFfbs3Ao','https://youtu.be/XwNhVQFMreU','https://ybgdrmbtkabymbhczqhc.supabase.co']:
  assert required in links, required
 assert all(run.font.size is None or run.font.size.pt==12 for t in d.tables for row in t.rows for cell in row.cells for p in cell.paragraphs for run in p.runs)
 info={'pdf_pages':len(reader.pages),'pdf_bytes':PDF_OUT.stat().st_size,'docx_bytes':DOCX_OUT.stat().st_size,'docx_paragraphs':len(d.paragraphs),'docx_tables':len(d.tables),'docx_images':len(d.inline_shapes),'pdf_link_annotations':len(links),'unique_link_destinations':len(set(links)),'section_pages':sections,'source_sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'code_blocks_preserved':sum(b[0]=='fence' and b[1]!='mermaid' for b in blocks),'substantive_text_pt':12}
 (EXPORT/'export-manifest.json').write_text(json.dumps(info,indent=2)+'\n')
 for src,dst in [(PDF_OUT,EXPORT/'Project 1 documentation - 02-P.pdf'),(DOCX_OUT,EXPORT/'Project 1 documentation - 02-P.docx')]:shutil.copy2(src,dst)
 print(json.dumps(info,indent=2))

def main():
 blocks=list(parse_markdown(SOURCE.read_text()));build_docx(blocks);sections=build_pdf(blocks);validate(blocks,sections)
if __name__=='__main__':main()
