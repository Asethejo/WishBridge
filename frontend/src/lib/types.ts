export type Wish = {
  id: number;
  title: string;
  description: string;
  category: string;
  amount_minor: number;
  funded_minor: number;
  remaining_minor: number;
  progress: number;
  city: string;
  urgency: string;
  status: string;
  anonymous: boolean;
  fulfilment_method: string;
  profile_text?: string | null;
  deadline: string | null;
  created_at: string;
  creator_name: string | null;
  is_verified: boolean;
  is_owner: boolean;
  rejection_reason?: string | null;
  risk?: { risk_level: string; risk_score: number; reasons: string[]; recommendation: string };
};

export type TokenOut = { access_token: string; refresh_token: string; token_type: string; role: string; full_name: string };

export type Offer = { id: number; wish_id: number; wish_title: string; help_type: string; help_label: string; message: string; status: string; created_at: string; helper_name?: string; helper_contact?: string | null; creator_contact?: { name: string; email: string }; creator_profile?: string | null };
