export interface Report {
  id: number;
  listingId: number;
  userId: number;
  reason: string;
  notes: string;
  status: string;
}

export interface ModerationAction {
  id: number;
  reportId: number;
  adminId: number;
  action: string;
  notes: string;
  createdAt: string;
}