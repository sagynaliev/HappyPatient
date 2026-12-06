import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DoctorOffices, LocationColumns, RefLocation } from './ReferenceLocations';

const mocks=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('../lib/api',()=>({api:mocks.api}));
const locations:RefLocation[]=[
  {id:'city',name:'Almaty',kind:'city',parentId:null,active:true},
  {id:'clinic',name:'Central Clinic',kind:'clinic',parentId:'city',active:true},
  {id:'floor',name:'Floor 1',kind:'floor',parentId:'clinic',active:true},
  {id:'office',name:'Room 101',kind:'office',parentId:'floor',active:true},
];
const doctors=[{id:'d1',name:'Dr. Amina Test',specialty:'Cardiology',locationId:null}];
beforeEach(()=>{vi.resetAllMocks();mocks.api.mockResolvedValue({});});
afterEach(cleanup);
function chooseOffice() {
  const dialog=screen.getByRole('dialog');
  for(const [label,text] of [['City','Almaty'],['Clinic','Central'],['Floor','Floor 1'],['Office','Room 101']]) {
    const input=within(dialog).getByRole('combobox',{name:label});
    fireEvent.change(input,{target:{value:text}});fireEvent.keyDown(input,{key:'Enter'});
  }
  return dialog;
}

describe('feedback stays with the changed reference record',()=>{
  it('confirms an office assignment in that doctor\'s row',async()=>{
    const saved=vi.fn().mockResolvedValue(undefined);
    render(<DoctorOffices doctors={doctors} locations={locations} onSaved={saved}/>);
    fireEvent.click(screen.getByRole('button',{name:'Assign'}));
    const dialog=chooseOffice();fireEvent.submit(within(dialog).getByRole('button',{name:'Save'}).closest('form')!);
    const notice=await screen.findByRole('status');
    expect(notice).toHaveTextContent('Dr. Amina Test — office updated.');
    expect(notice.closest('tr')).toHaveTextContent('Dr. Amina Test');
    expect(mocks.api).toHaveBeenCalledWith('/manager/doctors/d1/location',expect.objectContaining({method:'PATCH',body:JSON.stringify({locationId:'office'})}));
    expect(saved).toHaveBeenCalledOnce();expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('keeps a failed office save and the selected office in the dialog',async()=>{
    mocks.api.mockRejectedValue(new Error('This office is no longer active.'));
    render(<DoctorOffices doctors={doctors} locations={locations} onSaved={vi.fn()}/>);
    fireEvent.click(screen.getByRole('button',{name:'Assign'}));const dialog=chooseOffice();
    fireEvent.submit(within(dialog).getByRole('button',{name:'Save'}).closest('form')!);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('no longer active');
    expect(within(dialog).getByRole('combobox',{name:'Office'})).toHaveValue('Room 101');
  });
  it('confirms a location rename in its own hierarchy column',async()=>{
    render(<LocationColumns locations={locations} onSaved={vi.fn().mockResolvedValue(undefined)}/>);
    fireEvent.click(screen.getByRole('button',{name:'Actions for Almaty'}));fireEvent.click(screen.getByRole('menuitem',{name:'Rename'}));
    const dialog=screen.getByRole('dialog');const name=within(dialog).getByLabelText('City name');
    fireEvent.change(name,{target:{value:'Almaty City'}});fireEvent.submit(name.closest('form')!);
    const notice=await screen.findByRole('status');
    expect(notice).toHaveTextContent('Almaty renamed to Almaty City.');
    expect(notice.closest('.ad-col')).toHaveTextContent('Cities');expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('retains a location name after a failure and reports it beside the form',async()=>{
    mocks.api.mockRejectedValue(new Error('This city already exists.'));
    render(<LocationColumns locations={locations} onSaved={vi.fn()}/>);
    fireEvent.click(screen.getByRole('button',{name:'Add city'}));
    const dialog=screen.getByRole('dialog');const name=within(dialog).getByLabelText('City name');
    fireEvent.change(name,{target:{value:'Almaty'}});fireEvent.submit(name.closest('form')!);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already exists');expect(name).toHaveValue('Almaty');
  });
});
