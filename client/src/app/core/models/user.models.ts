export type UserRole = 'General User' | 'Admin';
export type UserStatus = 'Active' | 'Inactive';

export interface UserAccount {
  id: string;
  userId: string;
  password?: string;
  role: UserRole;
  fullName: string;
  email: string;
  department: string;
  status: UserStatus;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface LoginRequest {
  userId: string;
  password: string;
  role: UserRole;
  delayMs: number;
}

export interface AuthSession {
  token: string;
  user: UserAccount;
  message: string;
  delayMs: number;
}

export interface DashboardRecord {
  id: string;
  recordCode: string;
  title: string;
  summary: string;
  accessLevel: UserRole | 'All';
  ownerUserId: string;
  status: string;
  updatedAt: string;
}

export interface DashboardProfile {
  user: UserAccount;
  recordCount: number;
  visibleRecordCount: number;
  lastLoginAt: string | null;
}

export interface AdminUsersResponse {
  users: UserAccount[];
}