import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import AdminOperationsPage from './AdminOperationsPage';
const mocks=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('../lib/api',()=>({api:mocks.api}));
const base={id:'price1',kind:'visit',amountKzt:0,active:true,doctorId:null,categoryId:null,consultationType:null,serviceCode:null,serviceName:null,effectiveFrom:'2026-01-01T00:00:00Z',effectiveTo:null,versionOfId:null};
beforeEach(()=>{vi.resetAllMocks();mocks.api.mockImplementation(async(path:string,init?:RequestInit)=>{if(init)throw new Error('An active price already overlaps this date range.');if(path==='/manager/pricing')return {rules:[base]};if(path==='/manager/reference/categories')return {categories:[{id:'c1',name:'Cardiology',active:true,_count:{doctors:2}}]};if(path==='/manager/doctors')return {doctors:[]};if(path==='/manager/reference/locations')return {locations:[]};if(path==='/manager/reference/audit')return {audits:[]};if(path.startsWith('/manager/statistics'))return {totalVisits:0,utilization:null,noShowRate:null,newPatients:0,returningPatients:0,timeSeries:[],bySpecialty:[],byOffice:[],doctorWorkload:[]};throw new Error(path);});});
afterEach(cleanup);
describe('Manager business workspace',()=>{
  it('shows a genuine zero price without parking or technical controls',async()=>{render(<AdminOperationsPage view="pricing"/>);expect((await screen.findAllByText('0 KZT')).length).toBeGreaterThan(0);expect(screen.queryByText(/Parking/)).not.toBeInTheDocument();expect(screen.queryByText(/Database accuracy/)).not.toBeInTheDocument();});
  it('reports a price conflict and preserves the entered amount',async()=>{render(<AdminOperationsPage view="pricing"/>);fireEvent.click(await screen.findByRole('button',{name:'Add consultation price'}));const dialog=screen.getByRole('dialog',{name:'Add a consultation price'});const price=within(dialog).getByLabelText(/Price \(KZT\)/);fireEvent.change(price,{target:{value:'2500'}});fireEvent.submit(price.closest('form')!);expect(await within(dialog).findByRole('alert')).toHaveTextContent('overlaps');expect(price).toHaveValue(2500);});
  it('collects treatment name code and applicable specialty',async()=>{render(<AdminOperationsPage view="pricing"/>);fireEvent.click(await screen.findByRole('button',{name:/^Treatments/}));fireEvent.click(screen.getByRole('button',{name:'Add treatment'}));const dialog=screen.getByRole('dialog',{name:'Add a treatment'});expect(within(dialog).getByLabelText('Treatment name')).toBeRequired();expect(within(dialog).getByLabelText('Service code')).toBeRequired();expect(within(dialog).getByLabelText('Specialty')).toBeInTheDocument();expect(within(dialog).queryByLabelText('Doctor')).toBeNull();});
  it('restores focus and scrolling after Escape',async()=>{render(<AdminOperationsPage view="pricing"/>);const opener=await screen.findByRole('button',{name:'Add consultation price'});opener.focus();fireEvent.click(opener);expect(document.body.style.overflow).toBe('hidden');fireEvent.keyDown(document,{key:'Escape'});await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(opener).toHaveFocus();expect(document.body.style.overflow).toBe('');});
  it('shows an honest empty denominator and correct Almaty date boundaries',async()=>{render(<AdminOperationsPage view="statistics"/>);expect(await screen.findByText('No visits in the selected period.')).toBeInTheDocument();expect(screen.getAllByText('—')).toHaveLength(2);expect(screen.getByText(/Occupied visit minutes/)).toBeInTheDocument();const url=mocks.api.mock.calls.find(([p])=>p.startsWith('/manager/statistics'))![0];expect(decodeURIComponent(url)).toContain('T19:00:00.000Z');});
  it('keeps specialty and location business history',async()=>{render(<AdminOperationsPage view="reference"/>);expect(await screen.findByText('Cardiology')).toBeInTheDocument();expect(screen.getByText('Recent reference changes')).toBeInTheDocument();expect(screen.queryByText('Security log')).toBeNull();});
});

it('saves a searched doctor and places the success message beside its price', async () => {
  const doctors=Array.from({length:300},(_,index)=>({id:'d'+index,name:'Dr. Test '+index,specialty:index===299?'Cardiology':'Dentistry'}));
  let rules=[base];
  const original=mocks.api.getMockImplementation()!;
  mocks.api.mockImplementation(async(path:string,init?:RequestInit)=>{
    if(path==='/manager/doctors')return {doctors};
    if(path==='/manager/pricing'&&!init)return {rules};
    if(path==='/manager/pricing'&&init){const body=JSON.parse(String(init.body));const rule={...base,...body,id:'saved-price'};rules=[rule,...rules];return {rule};}
    return original(path,init);
  });
  render(<AdminOperationsPage view="pricing"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Add consultation price'}));
  const dialog=screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Applies to'),{target:{value:'doctor'}});
  const doctor=within(dialog).getByRole('combobox',{name:'Doctor'});
  fireEvent.change(doctor,{target:{value:'299 cardio'}});
  fireEvent.keyDown(doctor,{key:'Enter'});
  const amount=within(dialog).getByLabelText(/Price \(KZT\)/);
  fireEvent.change(amount,{target:{value:'18000'}});fireEvent.submit(amount.closest('form')!);
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  const notices=await screen.findAllByText('Price saved');
  expect(notices[0].closest('.mp-table-card')).not.toBeNull();
  expect(notices[0].closest('tr')?.previousElementSibling).toHaveTextContent('Dr. Test 299');
  expect(JSON.parse(String(mocks.api.mock.calls.find(([path,init])=>path==='/manager/pricing'&&init)?.[1]?.body)).doctorId).toBe('d299');
});

it('keeps a failed deactivation and its error inside the same dialog', async()=>{
  render(<AdminOperationsPage view="pricing"/>);
  fireEvent.click((await screen.findAllByRole('button',{name:'Deactivate'}))[0]);
  const dialog=screen.getByRole('dialog',{name:'Deactivate this price?'});
  fireEvent.click(within(dialog).getByRole('button',{name:'Deactivate price'}));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('overlaps');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('acknowledges a category rename directly under its record',async()=>{
  let name='Cardiology';const original=mocks.api.getMockImplementation()!;
  mocks.api.mockImplementation(async(path:string,init?:RequestInit)=>{
    if(path==='/manager/reference/categories'&&!init)return {categories:[{id:'c1',name,active:true,_count:{doctors:2}}]};
    if(path==='/manager/reference/categories/c1'&&init){name=JSON.parse(String(init.body)).name;return {category:{id:'c1',name,active:true}};}
    return original(path,init);
  });
  render(<AdminOperationsPage view="reference"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Edit'}));
  const editor=screen.getByLabelText('Editing category name');
  await waitFor(()=>expect(editor).toHaveFocus());
  expect(screen.getByText('Editing').closest('tr')).toHaveClass('is-editing');
  expect(screen.queryByLabelText('New category')).toBeNull();
  expect(document.querySelectorAll('#ad-category-edit-c1')).toHaveLength(1);
  fireEvent.change(editor,{target:{value:'Heart care'}});
  fireEvent.submit(editor.closest('form')!);
  const notice=await screen.findByRole('status');
  await waitFor(()=>expect(notice).toHaveTextContent('Category renamed to Heart care.'));
  expect(notice.closest('tr')?.previousElementSibling).toHaveTextContent('Heart care');
});

it('keeps a category error with its form and preserves the name for retry',async()=>{
  render(<AdminOperationsPage view="reference"/>);
  await screen.findByText('Cardiology');
  const name=screen.getByLabelText('New category');
  fireEvent.change(name,{target:{value:'Heart care'}});fireEvent.submit(name.closest('form')!);
  const error=await screen.findByRole('alert');
  expect(error.closest('.ad-category-form')).not.toBeNull();
  expect(name).toHaveValue('Heart care');
});

it('keeps a failed inline category edit in place and Cancel restores the row',async()=>{
  render(<AdminOperationsPage view="reference"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Edit'}));
  const editor=screen.getByLabelText('Editing category name');
  fireEvent.change(editor,{target:{value:'Heart care'}});
  fireEvent.submit(editor.closest('form')!);
  const error=await screen.findByRole('alert');
  expect(error.closest('.ad-category-editor-row')).not.toBeNull();
  expect(editor).toHaveValue('Heart care');
  fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
  expect(screen.queryByLabelText('Editing category name')).toBeNull();
  expect(screen.getByText('Cardiology')).toBeInTheDocument();
  expect(screen.getByLabelText('New category')).toHaveValue('');
});
