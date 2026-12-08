from pathlib import Path
from reportlab.pdfgen import canvas
import subprocess
R=Path(__file__).resolve().parents[1];D=R/'architecture/rendered'
import tempfile
pdf=Path(tempfile.gettempdir())/'happypatient-core-er.pdf'
c=canvas.Canvas(str(pdf),pagesize=(620,560))
c.setFillColorRGB(1,1,1);c.rect(0,0,620,560,fill=1,stroke=0)
c.setFont('Helvetica-Bold',18);c.setFillColorRGB(.05,.12,.2);c.drawCentredString(310,535,'Core ER view')
c.setFont('Helvetica',11);c.drawCentredString(310,516,'Selected declared relationships across eight models')
boxes={
'User':(25,408,['id PK','email UK']),
'Category':(235,408,['id PK','name UK']),
'Location':(445,408,['id PK','parentId FK nullable']),
'Doctor':(235,280,['id PK; userId FK UK','categoryId FK; locationId FK nullable']),
'DoctorApplication':(445,280,['id PK','doctorId FK UK']),
'MedicalEntry':(25,105,['id PK; patientId FK','doctorId FK; appointmentId FK nullable']),
'ScheduleSlot':(235,105,['id PK; doctorId FK','patientId FK nullable']),
'Receipt':(445,105,['id PK','slotId FK UK']),
}
def line(points,label,xy):
 c.setStrokeColorRGB(.12,.22,.33);c.setLineWidth(1.4)
 p=c.beginPath();p.moveTo(*points[0])
 for pt in points[1:]:p.lineTo(*pt)
 c.drawPath(p)
 # Direction identifies the referenced-to-dependent reading only; multiplicity is explicit.
 x,y=points[-1];a,b=points[-2];dx=x-a;dy=y-b;n=(dx*dx+dy*dy)**.5;ux=dx/n;uy=dy/n
 q=c.beginPath();q.moveTo(x,y);q.lineTo(x-7*ux+3*uy,y-7*uy-3*ux);q.lineTo(x-7*ux-3*uy,y-7*uy+3*ux);q.close();c.drawPath(q,fill=1)
 c.setFont('Helvetica',11);c.setFillColorRGB(.05,.12,.2);c.drawCentredString(*xy,label)
line([(100,408),(100,376),(265,376),(265,348)],'1 to 0..1 via userId',(161,383))
line([(310,408),(310,348)],'1 to many',(353,378))
line([(520,408),(520,380),(390,380),(390,348)],'0..1 to many',(451,388))
line([(385,314),(445,314)],'1 to 0..1',(416,330))
line([(310,280),(310,173)],'1 to many via doctorId',(393,227))
line([(385,139),(445,139)],'1 to 0..1',(415,185))
line([(235,139),(175,139)],'0..1 to many',(202,185))
line([(100,408),(12,408),(12,205),(270,205),(270,173)],'patient 0..1 to many',(122,211))
for name,(x,y,fields) in boxes.items():
 c.setFillColorRGB(1,1,1);c.setStrokeColorRGB(.12,.22,.33);c.roundRect(x,y,150,68,5,fill=1,stroke=1)
 c.setFillColorRGB(.08,.18,.29);c.roundRect(x,y+44,150,24,4,fill=1,stroke=0)
 c.setFillColorRGB(1,1,1);c.setFont('Helvetica-Bold',12);c.drawCentredString(x+75,y+52,name)
 c.setFillColorRGB(.05,.12,.2);c.setFont('Helvetica',8 if name in ['Doctor','MedicalEntry'] else 10)
 for i,t in enumerate(fields):c.drawString(x+7,y+28-i*14,t)
c.setFillColorRGB(.05,.12,.2);c.setFont('Helvetica',10)
c.drawString(25,66,'Multiplicity labels describe the referenced model and its dependent records.')
c.drawString(25,51,'PK = primary key; FK = declared foreign key; UK = unique constraint.')
c.drawString(25,36,'Full 19-model ER and all relationships remain in the detailed source and domain panels.')
c.save()
subprocess.run(['pdftoppm','-singlefile','-scale-to','2200','-png',str(pdf),str(D/'04-core-er-readable')],check=True,capture_output=True)
