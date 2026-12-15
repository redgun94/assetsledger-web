import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  let fixture: ComponentFixture<StatusBadgeComponent>;

  const render = (status: string) => {
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('.badge')!;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusBadgeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusBadgeComponent);
  });

  it('shows a label and tone for each status', () => {
    expect(render('NEEDS_REVIEW').textContent).toBe('Needs review');
    expect(render('NEEDS_REVIEW').classList).toContain('badge--warning');
    expect(render('VERIFIED').classList).toContain('badge--success');
    expect(render('LINK_SENT').classList).toContain('badge--info');
    expect(render('LINK_EXPIRED').textContent).toBe('Link expired');
    expect(render('NO_ACTION').textContent).toBe('Not started');
  });
});
