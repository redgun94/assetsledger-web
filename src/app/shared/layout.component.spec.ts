import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { LayoutComponent } from './layout.component';
import { AuthService } from '../core/auth.service';
import { environment } from '../../environments/environment';

describe('LayoutComponent', () => {
  let fixture: ComponentFixture<LayoutComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('shows the loan officer name and NMLS', () => {
    httpMock.expectOne(`${environment.apiUrl}/me`).flush({ name: 'Daniela', lastName: 'Ortiz' });
    httpMock.expectOne(`${environment.apiUrl}/me/loan-officer`).flush({ nmls: '2045871', officerType: 'LOAN_OFFICER' });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).querySelector('.nav__user')?.textContent;
    expect(text).toContain('Daniela Ortiz');
    expect(text).toContain('NMLS 2045871');
  });

  it('hides the profile block when it cannot be loaded', () => {
    httpMock.expectOne(`${environment.apiUrl}/me`).flush({}, { status: 500, statusText: 'Error' });
    // forkJoin cancels the other request once one fails.
    httpMock.match(`${environment.apiUrl}/me/loan-officer`);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.nav__user')).toBeNull();
    // Signing out must stay possible even without the profile.
    expect((fixture.nativeElement as HTMLElement).querySelector('.nav__signout')).not.toBeNull();
  });

  it('clears the session and goes to login on sign out', () => {
    httpMock.match(() => true);
    const signOut = spyOn(TestBed.inject(AuthService), 'signOut');
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.nav__signout')!.click();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
