/** Mirrors the backend enum com.avocadotech.assetsledger.loanofficer.OfficerType. */
export type OfficerType = 'LOAN_OFFICER' | 'ASSISTANT' | 'PROCESSOR';

/** Mirrors LoanOfficerRequestDto (POST /me/loan-officer). */
export interface LoanOfficerRequest {
  /** Required only for LOAN_OFFICER; max 20 chars. */
  nmls: string | null;
  officerType: OfficerType;
  companyNmls: string;
}

/** Mirrors the backend enum com.avocadotech.assetsledger.company.CompanyType. */
export type CompanyType = 'BROKER' | 'LENDER' | 'OTHER';

/** Mirrors AddressDto. */
export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

/** Mirrors CompanyResponseDto (GET /companies?name=). */
export interface Company {
  name: string;
  companyNmls: string;
  companyType: CompanyType;
  address: Address | null;
}

/** Mirrors CompanyRequestDto (POST /companies). Address is optional, but complete when sent. */
export interface CompanyRequest {
  nmls: string;
  companyName: string;
  companyType: CompanyType;
  address: Address | null;
}

/** Mirrors LoanOfficerResponseDto. */
export interface LoanOfficerResponse {
  nmls: string | null;
  officerType: OfficerType;
}
