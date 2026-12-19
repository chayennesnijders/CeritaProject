export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ambassadors: {
        Row: { user_id: string; code: string; active: boolean; hall_of_fame: boolean; agreed_at: string | null; added_by: string | null; created_at: string }
        Insert: { user_id: string; code: string; active?: boolean; hall_of_fame?: boolean; agreed_at?: string | null; added_by?: string | null; created_at?: string }
        Update: { user_id?: string; code?: string; active?: boolean; hall_of_fame?: boolean; agreed_at?: string | null; added_by?: string | null; created_at?: string }
        Relationships: []
      }
      pioneer_settings: {
        Row: { id: boolean; open: boolean; opened_at: string | null; updated_at: string }
        Insert: { id?: boolean; open?: boolean; opened_at?: string | null; updated_at?: string }
        Update: { id?: boolean; open?: boolean; opened_at?: string | null; updated_at?: string }
        Relationships: []
      }
      ambassador_settings: {
        Row: { id: boolean; rewards_live: boolean; updated_at: string }
        Insert: { id?: boolean; rewards_live?: boolean; updated_at?: string }
        Update: { id?: boolean; rewards_live?: boolean; updated_at?: string }
        Relationships: []
      }
      ambassador_tasks: {
        Row: { id: string; title: string; body: string; points: number; active: boolean; starts: string | null; due: string | null; created_at: string }
        Insert: { id?: string; title: string; body?: string; points?: number; active?: boolean; starts?: string | null; due?: string | null; created_at?: string }
        Update: { id?: string; title?: string; body?: string; points?: number; active?: boolean; starts?: string | null; due?: string | null; created_at?: string }
        Relationships: []
      }
      ambassador_submissions: {
        Row: { id: string; task_id: string | null; user_id: string; url: string | null; photo_path: string | null; note: string; status: string; points: number; created_at: string; reviewed_at: string | null }
        Insert: { id?: string; task_id?: string | null; user_id: string; url?: string | null; photo_path?: string | null; note?: string; status?: string; points?: number; created_at?: string; reviewed_at?: string | null }
        Update: { id?: string; task_id?: string | null; user_id?: string; url?: string | null; photo_path?: string | null; note?: string; status?: string; points?: number; created_at?: string; reviewed_at?: string | null }
        Relationships: []
      }
      coaches: {
        Row: {
          active: boolean
          added_by: string | null
          bio: string | null
          created_at: string
          title: string
          user_id: string
        }
        Insert: {
          active?: boolean
          added_by?: string | null
          bio?: string | null
          created_at?: string
          title: string
          user_id: string
        }
        Update: {
          active?: boolean
          added_by?: string | null
          bio?: string | null
          created_at?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      gratitude_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      themes: {
        Row: {
          created_at: string
          description: string | null
          emoji: string
          id: string
          month: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          emoji?: string
          id?: string
          month: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          emoji?: string
          id?: string
          month?: string
          title?: string
        }
        Relationships: []
      }
      theme_entries: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"]
          body: string | null
          created_at: string
          id: string
          image_path: string | null
          kind: string
          show_name: boolean
          status: string
          theme_id: string
          user_id: string
        }
        Insert: {
          age_group: Database["public"]["Enums"]["age_group"]
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          kind: string
          show_name?: boolean
          status?: string
          theme_id: string
          user_id: string
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"]
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          kind?: string
          show_name?: boolean
          status?: string
          theme_id?: string
          user_id?: string
        }
        Relationships: []
      }
      mean_word_flags: {
        Row: {
          count: number
          created_at: string
          day: string
          id: string
          user_id: string
        }
        Insert: {
          count: number
          created_at?: string
          day?: string
          id?: string
          user_id: string
        }
        Update: {
          count?: number
          created_at?: string
          day?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      safety_plans: {
        Row: {
          plan: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          plan?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          plan?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      anon_questions: {
        Row: {
          coaches_notified: boolean
          age_group: Database["public"]["Enums"]["age_group"]
          answer: string | null
          answer_seen: boolean
          answered_at: string | null
          answered_by: string | null
          body: string
          created_at: string
          id: string
          published: boolean
          status: string
          user_id: string
        }
        Insert: {
          coaches_notified?: boolean
          age_group: Database["public"]["Enums"]["age_group"]
          answer?: string | null
          answer_seen?: boolean
          answered_at?: string | null
          answered_by?: string | null
          body: string
          created_at?: string
          id?: string
          published?: boolean
          status?: string
          user_id: string
        }
        Update: {
          coaches_notified?: boolean
          age_group?: Database["public"]["Enums"]["age_group"]
          answer?: string | null
          answer_seen?: boolean
          answered_at?: string | null
          answered_by?: string | null
          body?: string
          created_at?: string
          id?: string
          published?: boolean
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"]
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          link: string | null
          minutes: number
          starts_at: string
          title: string
        }
        Insert: {
          age_group: Database["public"]["Enums"]["age_group"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          link?: string | null
          minutes?: number
          starts_at: string
          title: string
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          link?: string | null
          minutes?: number
          starts_at?: string
          title?: string
        }
        Relationships: []
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          reminded: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          reminded?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          reminded?: boolean
          user_id?: string
        }
        Relationships: []
      }
      lessons: {
        Row: {
          id: string
          title: string
          summary: string
          audience: string
          minutes: number
          theme: string
          emoji: string
          is_free: boolean
          published: boolean
          sort: number
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          summary?: string
          audience?: string
          minutes?: number
          theme?: string
          emoji?: string
          is_free?: boolean
          published?: boolean
          sort?: number
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          summary?: string
          audience?: string
          minutes?: number
          theme?: string
          emoji?: string
          is_free?: boolean
          published?: boolean
          sort?: number
          created_at?: string
        }
        Relationships: []
      }
      lesson_files: {
        Row: {
          id: string
          lesson_id: string
          label: string
          path: string
          sort: number
          created_at: string
        }
        Insert: {
          id?: string
          lesson_id: string
          label: string
          path: string
          sort?: number
          created_at?: string
        }
        Update: {
          id?: string
          lesson_id?: string
          label?: string
          path?: string
          sort?: number
          created_at?: string
        }
        Relationships: []
      }
      school_licenses: {
        Row: {
          id: string
          school: string
          contact: string
          code: string
          valid_until: string
          active: boolean
          note: string
          max_teachers: number
          created_at: string
        }
        Insert: {
          id?: string
          school: string
          contact?: string
          code: string
          valid_until: string
          active?: boolean
          note?: string
          max_teachers?: number
          created_at?: string
        }
        Update: {
          id?: string
          school?: string
          contact?: string
          code?: string
          valid_until?: string
          active?: boolean
          note?: string
          max_teachers?: number
          created_at?: string
        }
        Relationships: []
      }
      studio_settings: {
        Row: { id: boolean; open_categories: string[]; fee_percent: number; updated_at: string; min_hourly: Json; min_hourly_from: string }
        Insert: { id?: boolean; open_categories?: string[]; fee_percent?: number; updated_at?: string; min_hourly?: Json; min_hourly_from?: string }
        Update: { id?: boolean; open_categories?: string[]; fee_percent?: number; updated_at?: string; min_hourly?: Json; min_hourly_from?: string }
        Relationships: []
      }
      studio_orgs: {
        Row: { user_id: string; name: string; kind: string; city: string; province: string | null; website: string | null; about: string; youth_goals: string[]; youth_link: string; phone: string | null; rules_ok: boolean; status: string; admin_note: string | null; reviewed_at: string | null; created_at: string; updated_at: string }
        Insert: { user_id: string; name: string; kind?: string; city?: string; province?: string | null; website?: string | null; about?: string; youth_goals?: string[]; youth_link?: string; phone?: string | null; rules_ok?: boolean; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string }
        Update: { user_id?: string; name?: string; kind?: string; city?: string; province?: string | null; website?: string | null; about?: string; youth_goals?: string[]; youth_link?: string; phone?: string | null; rules_ok?: boolean; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      studio_talents: {
        Row: { user_id: string; display_name: string; birthdate: string; city: string; province: string | null; travel: string; categories: string[]; skills: string[]; about: string; experience: string; availability: string; rate_wish: string; portfolio: string[]; phone: string | null; visible: boolean; rules_ok: boolean; status: string; admin_note: string | null; reviewed_at: string | null; created_at: string; updated_at: string }
        Insert: { user_id: string; display_name: string; birthdate: string; city?: string; province?: string | null; travel?: string; categories?: string[]; skills?: string[]; about?: string; experience?: string; availability?: string; rate_wish?: string; portfolio?: string[]; phone?: string | null; visible?: boolean; rules_ok?: boolean; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string }
        Update: { user_id?: string; display_name?: string; birthdate?: string; city?: string; province?: string | null; travel?: string; categories?: string[]; skills?: string[]; about?: string; experience?: string; availability?: string; rate_wish?: string; portfolio?: string[]; phone?: string | null; visible?: boolean; rules_ok?: boolean; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      studio_listings: {
        Row: { id: string; org_id: string; category: string; title: string; description: string; tasks: string; for_whom: string; where_mode: string; city: string; province: string | null; starts_on: string | null; ends_on: string | null; spots: number; min_age: number; max_age: number; pay_type: string; pay_amount: number | null; pay_note: string; skills: string[]; youth_goals: string[]; youth_link: string; status: string; admin_note: string | null; reviewed_at: string | null; created_at: string; updated_at: string; pay_hours: number | null; pay_when: string; cancel_terms: string }
        Insert: { id?: string; org_id?: string; category: string; title: string; description?: string; tasks?: string; for_whom?: string; where_mode?: string; city?: string; province?: string | null; starts_on?: string | null; ends_on?: string | null; spots?: number; min_age?: number; max_age?: number; pay_type?: string; pay_amount?: number | null; pay_note?: string; skills?: string[]; youth_goals?: string[]; youth_link?: string; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string; pay_hours?: number | null; pay_when?: string; cancel_terms?: string }
        Update: { id?: string; org_id?: string; category?: string; title?: string; description?: string; tasks?: string; for_whom?: string; where_mode?: string; city?: string; province?: string | null; starts_on?: string | null; ends_on?: string | null; spots?: number; min_age?: number; max_age?: number; pay_type?: string; pay_amount?: number | null; pay_note?: string; skills?: string[]; youth_goals?: string[]; youth_link?: string; status?: string; admin_note?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string; pay_hours?: number | null; pay_when?: string; cancel_terms?: string }
        Relationships: []
      }
      studio_applications: {
        Row: { id: string; listing_id: string; talent_id: string; motivation: string; examples: string[]; share_ok: boolean; status: string; org_note: string | null; created_at: string; updated_at: string; pay_response: string; proposed_amount: number | null; question: string | null; org_reply: string | null }
        Insert: { id?: string; listing_id: string; talent_id: string; motivation: string; examples?: string[]; share_ok?: boolean; status?: string; org_note?: string | null; created_at?: string; updated_at?: string; pay_response?: string; proposed_amount?: number | null; question?: string | null; org_reply?: string | null }
        Update: { id?: string; listing_id?: string; talent_id?: string; motivation?: string; examples?: string[]; share_ok?: boolean; status?: string; org_note?: string | null; created_at?: string; updated_at?: string; pay_response?: string; proposed_amount?: number | null; question?: string | null; org_reply?: string | null }
        Relationships: []
      }
      studio_invites: {
        Row: { id: string; listing_id: string; talent_id: string; message: string; status: string; created_at: string }
        Insert: { id?: string; listing_id: string; talent_id: string; message?: string; status?: string; created_at?: string }
        Update: { id?: string; listing_id?: string; talent_id?: string; message?: string; status?: string; created_at?: string }
        Relationships: []
      }
      studio_matches: {
        Row: { id: string; application_id: string; listing_id: string; org_id: string; talent_id: string; status: string; agreed_amount: number | null; fee_percent: number | null; fee_amount: number | null; org_paid_at: string | null; talent_paid_at: string | null; admin_note: string | null; created_at: string; updated_at: string; pay_type: string | null; pay_when: string | null; work_terms: string; cancel_terms: string; org_ok_at: string | null; talent_ok_at: string | null }
        Insert: { id?: string; application_id: string; listing_id: string; org_id?: string; talent_id: string; status?: string; agreed_amount?: number | null; fee_percent?: number | null; fee_amount?: number | null; org_paid_at?: string | null; talent_paid_at?: string | null; admin_note?: string | null; created_at?: string; updated_at?: string; pay_type?: string | null; pay_when?: string | null; work_terms?: string; cancel_terms?: string; org_ok_at?: string | null; talent_ok_at?: string | null }
        Update: { id?: string; application_id?: string; listing_id?: string; org_id?: string; talent_id?: string; status?: string; agreed_amount?: number | null; fee_percent?: number | null; fee_amount?: number | null; org_paid_at?: string | null; talent_paid_at?: string | null; admin_note?: string | null; created_at?: string; updated_at?: string; pay_type?: string | null; pay_when?: string | null; work_terms?: string; cancel_terms?: string; org_ok_at?: string | null; talent_ok_at?: string | null }
        Relationships: []
      }
      studio_reports: {
        Row: { id: string; reporter: string; target_type: string; target_id: string; reason: string; details: string; status: string; created_at: string }
        Insert: { id?: string; reporter: string; target_type: string; target_id: string; reason: string; details?: string; status?: string; created_at?: string }
        Update: { id?: string; reporter?: string; target_type?: string; target_id?: string; reason?: string; details?: string; status?: string; created_at?: string }
        Relationships: []
      }
      partner_training: {
        Row: { user_id: string; level: string; lessons_done: string[]; practice_done: string[]; quiz_set: string[] | null; quiz_started_at: string | null; quiz_attempts: number; quiz_best: number | null; passed_at: string | null; approved_at: string | null; created_at: string; updated_at: string }
        Insert: { user_id: string; level: string; lessons_done?: string[]; practice_done?: string[]; quiz_set?: string[] | null; quiz_started_at?: string | null; quiz_attempts?: number; quiz_best?: number | null; passed_at?: string | null; approved_at?: string | null; created_at?: string; updated_at?: string }
        Update: { user_id?: string; level?: string; lessons_done?: string[]; practice_done?: string[]; quiz_set?: string[] | null; quiz_started_at?: string | null; quiz_attempts?: number; quiz_best?: number | null; passed_at?: string | null; approved_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      partner_prefs: {
        Row: { user_id: string; ways: string[]; reach: string; province: string | null; capacity: number | null; brands: string[]; updated_at: string; paused: boolean }
        Insert: { user_id: string; ways?: string[]; reach?: string; province?: string | null; capacity?: number | null; brands?: string[]; updated_at?: string; paused?: boolean }
        Update: { user_id?: string; ways?: string[]; reach?: string; province?: string | null; capacity?: number | null; brands?: string[]; updated_at?: string; paused?: boolean }
        Relationships: []
      }
      assignments: {
        Row: { id: string; brand: string; organisation: string; org_type: string; city: string; province: string | null; contact_ways: string[]; question: string | null; contact_name: string; contact_role: string | null; email: string | null; phone: string | null; intake_id: string | null; status: string; partner_id: string | null; lead_id: string | null; created_at: string; assigned_at: string | null; contacted_at: string | null; expected_value: number | null; from_lead: boolean }
        Insert: { id?: string; brand?: string; organisation: string; org_type: string; city: string; province?: string | null; contact_ways: string[]; question?: string | null; contact_name: string; contact_role?: string | null; email?: string | null; phone?: string | null; intake_id?: string | null; status?: string; partner_id?: string | null; lead_id?: string | null; created_at?: string; assigned_at?: string | null; contacted_at?: string | null; expected_value?: number | null; from_lead?: boolean }
        Update: { id?: string; brand?: string; organisation?: string; org_type?: string; city?: string; province?: string | null; contact_ways?: string[]; question?: string | null; contact_name?: string; contact_role?: string | null; email?: string | null; phone?: string | null; intake_id?: string | null; status?: string; partner_id?: string | null; lead_id?: string | null; created_at?: string; assigned_at?: string | null; contacted_at?: string | null; expected_value?: number | null; from_lead?: boolean }
        Relationships: []
      }
      assignment_invites: {
        Row: { assignment_id: string; partner_id: string; status: string; created_at: string; answered_at: string | null }
        Insert: { assignment_id: string; partner_id: string; status?: string; created_at?: string; answered_at?: string | null }
        Update: { assignment_id?: string; partner_id?: string; status?: string; created_at?: string; answered_at?: string | null }
        Relationships: []
      }
      trial_signups: {
        Row: { id: string; email: string; name: string | null; organisation: string | null; org_type: string | null; contact_ok: boolean; ref_code: string | null; status: string; admin_note: string | null; created_at: string }
        Insert: { id?: string; email: string; name?: string | null; organisation?: string | null; org_type?: string | null; contact_ok?: boolean; ref_code?: string | null; status?: string; admin_note?: string | null; created_at?: string }
        Update: { id?: string; email?: string; name?: string | null; organisation?: string | null; org_type?: string | null; contact_ok?: boolean; ref_code?: string | null; status?: string; admin_note?: string | null; created_at?: string }
        Relationships: []
      }
      trial_downloads: {
        Row: { id: number; signup_id: string; lesson_id: string | null; file_id: string | null; created_at: string }
        Insert: { id?: number; signup_id: string; lesson_id?: string | null; file_id?: string | null; created_at?: string }
        Update: { id?: number; signup_id?: string; lesson_id?: string | null; file_id?: string | null; created_at?: string }
        Relationships: []
      }
      lesson_downloads: {
        Row: {
          id: number
          lesson_id: string | null
          file_id: string | null
          license_id: string | null
          created_at: string
        }
        Insert: {
          id?: number
          lesson_id?: string | null
          file_id?: string | null
          license_id?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          lesson_id?: string | null
          file_id?: string | null
          license_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      story_photos: {
        Row: { path: string; hash: string | null; hidden: boolean; created_by: string | null; created_at: string }
        Insert: { path: string; hash?: string | null; hidden?: boolean; created_by?: string | null; created_at?: string }
        Update: { path?: string; hash?: string | null; hidden?: boolean; created_by?: string | null; created_at?: string }
        Relationships: []
      }
      parent_settings: {
        Row: { user_id: string; child_ages: string[]; updated_at: string }
        Insert: { user_id: string; child_ages?: string[]; updated_at?: string }
        Update: { user_id?: string; child_ages?: string[]; updated_at?: string }
        Relationships: []
      }
      partner_applications: {
        Row: { id: string; name: string; email: string; phone: string | null; city: string | null; hours: string | null; experience: string | null; motivation: string | null; status: string; code: string | null; decided_at: string | null; created_at: string; brands: string[]; quiz: Json | null }
        Insert: { id?: string; name: string; email: string; phone?: string | null; city?: string | null; hours?: string | null; experience?: string | null; motivation?: string | null; brands?: string[]; quiz?: Json | null; status?: string; code?: string | null; decided_at?: string | null; created_at?: string }
        Update: { id?: string; name?: string; email?: string; phone?: string | null; city?: string | null; hours?: string | null; experience?: string | null; motivation?: string | null; brands?: string[]; quiz?: Json | null; status?: string; code?: string | null; decided_at?: string | null; created_at?: string }
        Relationships: []
      }
      partners: {
        Row: { user_id: string; application_id: string | null; name: string; active: boolean; created_at: string; ref_code: string | null }
        Insert: { user_id: string; application_id?: string | null; name: string; active?: boolean; created_at?: string; ref_code?: string | null }
        Update: { user_id?: string; application_id?: string | null; name?: string; active?: boolean; created_at?: string; ref_code?: string | null }
        Relationships: []
      }
      partner_leads: {
        Row: { id: string; partner_id: string; organisation: string; org_type: string; city: string; contact_name: string; contact_role: string | null; contact_email: string | null; contact_phone: string | null; appointment_at: string | null; notes: string | null; status: string; earned: number | null; paid_at: string | null; admin_note: string | null; created_at: string; updated_at: string; brand: string; deal: string | null; revenue: number | null; sale_type: string | null; sales_partner_id: string | null; lead_share: boolean }
        Insert: { id?: string; partner_id: string; organisation: string; org_type: string; city: string; contact_name: string; contact_role?: string | null; contact_email?: string | null; contact_phone?: string | null; appointment_at?: string | null; notes?: string | null; status?: string; earned?: number | null; paid_at?: string | null; admin_note?: string | null; created_at?: string; updated_at?: string; brand?: string; deal?: string | null; revenue?: number | null; sale_type?: string | null; sales_partner_id?: string | null; lead_share?: boolean }
        Update: { id?: string; partner_id?: string; organisation?: string; org_type?: string; city?: string; contact_name?: string; contact_role?: string | null; contact_email?: string | null; contact_phone?: string | null; appointment_at?: string | null; notes?: string | null; status?: string; earned?: number | null; paid_at?: string | null; admin_note?: string | null; created_at?: string; updated_at?: string; brand?: string; deal?: string | null; revenue?: number | null; sale_type?: string | null; sales_partner_id?: string | null; lead_share?: boolean }
        Relationships: []
      }
      partner_payouts: {
        Row: { id: string; lead_id: string; partner_id: string; amount: number; label: string; paid_at: string | null; created_at: string; base_amount: number | null; percent: number | null; school_paid_at: string | null; cancelled_at: string | null; cancel_note: string | null; role: string; payment_id: string | null }
        Insert: { id?: string; lead_id: string; partner_id?: string; amount: number; label: string; paid_at?: string | null; created_at?: string; base_amount?: number | null; percent?: number | null; school_paid_at?: string | null; cancelled_at?: string | null; cancel_note?: string | null; role?: string; payment_id?: string | null }
        Update: { id?: string; lead_id?: string; partner_id?: string; amount?: number; label?: string; paid_at?: string | null; created_at?: string; base_amount?: number | null; percent?: number | null; school_paid_at?: string | null; cancelled_at?: string | null; cancel_note?: string | null; role?: string; payment_id?: string | null }
        Relationships: []
      }
      school_intakes: {
        Row: { id: string; organisation: string; org_type: string; city: string; contact_name: string; contact_role: string | null; email: string; phone: string | null; preferred: string; answers: Json | null; advice: string | null; notes: string | null; via_partner: string | null; lead_id: string | null; status: string; admin_note: string | null; license_code: string | null; created_at: string; contact_ways: string[] | null; province: string | null; share_ok: boolean }
        Insert: { id?: string; organisation: string; org_type: string; city: string; contact_name: string; contact_role?: string | null; email: string; phone?: string | null; preferred: string; answers?: Json | null; advice?: string | null; notes?: string | null; via_partner?: string | null; lead_id?: string | null; status?: string; admin_note?: string | null; license_code?: string | null; created_at?: string; contact_ways?: string[] | null; province?: string | null; share_ok?: boolean }
        Update: { id?: string; organisation?: string; org_type?: string; city?: string; contact_name?: string; contact_role?: string | null; email?: string; phone?: string | null; preferred?: string; answers?: Json | null; advice?: string | null; notes?: string | null; via_partner?: string | null; lead_id?: string | null; status?: string; admin_note?: string | null; license_code?: string | null; created_at?: string; contact_ways?: string[] | null; province?: string | null; share_ok?: boolean }
        Relationships: []
      }
      partner_settings: {
        Row: { id: boolean; per_appointment: number | null; per_licence: number | null; licence_percent: number | null; payout_note: string | null; updated_at: string; project_monthly: string | null; project_yearly: string | null; studio_deal: string | null; studio_monthly: string | null; whatsapp_group: string | null; owner_whatsapp: string | null; lead_percent: number; self_percent: number; training_auto_approve: boolean; sales_percent: number }
        Insert: { id?: boolean; per_appointment?: number | null; per_licence?: number | null; licence_percent?: number | null; payout_note?: string | null; updated_at?: string; project_monthly?: string | null; project_yearly?: string | null; studio_deal?: string | null; studio_monthly?: string | null; whatsapp_group?: string | null; owner_whatsapp?: string | null; lead_percent?: number; self_percent?: number; training_auto_approve?: boolean; sales_percent?: number }
        Update: { id?: boolean; per_appointment?: number | null; per_licence?: number | null; licence_percent?: number | null; payout_note?: string | null; updated_at?: string; project_monthly?: string | null; project_yearly?: string | null; studio_deal?: string | null; studio_monthly?: string | null; whatsapp_group?: string | null; owner_whatsapp?: string | null; lead_percent?: number; self_percent?: number; training_auto_approve?: boolean; sales_percent?: number }
        Relationships: []
      }
      teachers: {
        Row: { user_id: string; license_id: string | null; created_at: string; levels: string[] }
        Insert: { user_id: string; license_id?: string | null; created_at?: string; levels?: string[] }
        Update: { user_id?: string; license_id?: string | null; created_at?: string; levels?: string[] }
        Relationships: []
      }
      tester_progress: {
        Row: { user_id: string; role: string; checks: Json; notes: Json; started_at: string; updated_at: string }
        Insert: { user_id: string; role: string; checks?: Json; notes?: Json; started_at?: string; updated_at?: string }
        Update: { user_id?: string; role?: string; checks?: Json; notes?: Json; started_at?: string; updated_at?: string }
        Relationships: []
      }
      guide_progress: {
        Row: {
          user_id: string
          guide: string
          step: number
          plan: string
          completed_at: string | null
          reflection: string | null
          reflected_at: string | null
          updated_at: string
        }
        Insert: {
          user_id: string
          guide: string
          step?: number
          plan?: string
          completed_at?: string | null
          reflection?: string | null
          reflected_at?: string | null
          updated_at?: string
        }
        Update: {
          user_id?: string
          guide?: string
          step?: number
          plan?: string
          completed_at?: string | null
          reflection?: string | null
          reflected_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      parent_checks: {
        Row: {
          user_id: string
          day: string
          kind: string
          created_at: string
        }
        Insert: {
          user_id: string
          day: string
          kind: string
          created_at?: string
        }
        Update: {
          user_id?: string
          day?: string
          kind?: string
          created_at?: string
        }
        Relationships: []
      }
      buddy_settings: {
        Row: {
          id: number
          enabled: boolean
          model: string
          daily_limit: number
          context_messages: number
          max_reply_tokens: number
          extra_instructions: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          enabled?: boolean
          model?: string
          daily_limit?: number
          context_messages?: number
          max_reply_tokens?: number
          extra_instructions?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          enabled?: boolean
          model?: string
          daily_limit?: number
          context_messages?: number
          max_reply_tokens?: number
          extra_instructions?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      buddy_prefs: {
        Row: {
          user_id: string
          accepted_at: string | null
          created_at: string
        }
        Insert: {
          user_id: string
          accepted_at?: string | null
          created_at?: string
        }
        Update: {
          user_id?: string
          accepted_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      buddy_conversations: {
        Row: {
          id: string
          user_id: string
          title: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      buddy_messages: {
        Row: {
          id: string
          conversation_id: string
          user_id: string
          role: string
          content: string
          safety: boolean
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          user_id: string
          role: string
          content: string
          safety?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          user_id?: string
          role?: string
          content?: string
          safety?: boolean
          created_at?: string
        }
        Relationships: []
      }
      buddy_profiles: {
        Row: {
          interests: string[]
          looking: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          interests?: string[]
          looking?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          interests?: string[]
          looking?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      future_letters: {
        Row: {
          body: string
          created_at: string
          id: string
          notified: boolean
          open_at: string
          opened_at: string | null
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          notified?: boolean
          open_at: string
          opened_at?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          notified?: boolean
          open_at?: string
          opened_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      playlists: {
        Row: {
          created_at: string
          description: string | null
          emoji: string
          id: string
          min_age: number
          sort: number
          title: string
          url: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          emoji?: string
          id?: string
          min_age?: number
          sort?: number
          title: string
          url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          emoji?: string
          id?: string
          min_age?: number
          sort?: number
          title?: string
          url?: string
        }
        Relationships: []
      }
      song_tips: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"]
          artist: string
          created_at: string
          hidden: boolean
          id: string
          title: string
          url: string | null
          user_id: string
        }
        Insert: {
          age_group: Database["public"]["Enums"]["age_group"]
          artist: string
          created_at?: string
          hidden?: boolean
          id?: string
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"]
          artist?: string
          created_at?: string
          hidden?: boolean
          id?: string
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      song_tip_likes: {
        Row: {
          tip_id: string
          user_id: string
        }
        Insert: {
          tip_id: string
          user_id: string
        }
        Update: {
          tip_id?: string
          user_id?: string
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string | null
          post_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      polls: {
        Row: {
          created_at: string
          created_by: string
          group_id: string
          id: string
          options: string[]
          question: string
        }
        Insert: {
          created_at?: string
          created_by: string
          group_id: string
          id?: string
          options: string[]
          question: string
        }
        Update: {
          created_at?: string
          created_by?: string
          group_id?: string
          id?: string
          options?: string[]
          question?: string
        }
        Relationships: []
      }
      poll_votes: {
        Row: {
          created_at: string
          option: number
          poll_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          option: number
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option?: number
          poll_id?: string
          user_id?: string
        }
        Relationships: []
      }
      mood_entries: {
        Row: {
          created_at: string
          day: string
          mood: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          mood: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          mood?: string
          user_id?: string
        }
        Relationships: []
      }
      compliments: {
        Row: {
          compliment: number
          created_at: string
          from_id: string
          id: string
          to_id: string
        }
        Insert: {
          compliment: number
          created_at?: string
          from_id: string
          id?: string
          to_id: string
        }
        Update: {
          compliment?: number
          created_at?: string
          from_id?: string
          id?: string
          to_id?: string
        }
        Relationships: []
      }
      group_challenge_checkins: {
        Row: {
          day: string
          group_id: string
          user_id: string
        }
        Insert: {
          day?: string
          group_id: string
          user_id: string
        }
        Update: {
          day?: string
          group_id?: string
          user_id?: string
        }
        Relationships: []
      }
      group_challenge_claims: {
        Row: {
          group_id: string
          user_id: string
          week: string
        }
        Insert: {
          group_id: string
          user_id: string
          week: string
        }
        Update: {
          group_id?: string
          user_id?: string
          week?: string
        }
        Relationships: []
      }
      chat_games: {
        Row: {
          conversation_id: string | null
          created_at: string
          created_by: string
          game: string
          group_id: string | null
          id: string
          moves: number
          players: string[]
          state: Json
          status: string
          turn: string | null
          updated_at: string
          winner: string | null
        }
        Insert: {
          conversation_id?: string | null
          created_at?: string
          created_by: string
          game: string
          group_id?: string | null
          id?: string
          moves?: number
          players: string[]
          state?: Json
          status?: string
          turn?: string | null
          updated_at?: string
          winner?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          created_by?: string
          game?: string
          group_id?: string | null
          id?: string
          moves?: number
          players?: string[]
          state?: Json
          status?: string
          turn?: string | null
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      admin_push_state: {
        Row: { id: number; last_run: string }
        Insert: { id?: number; last_run?: string }
        Update: { id?: number; last_run?: string }
        Relationships: []
      }
      admin_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          replied_at: string | null
          replied_by: string | null
          reply: string | null
          reply_seen: boolean
          status: string
          topic: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          reply_seen?: boolean
          status?: string
          topic?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          reply_seen?: boolean
          status?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_news_seen: {
        Row: { push: boolean; seen_at: string; user_id: string }
        Insert: { push?: boolean; seen_at?: string; user_id: string }
        Update: { push?: boolean; seen_at?: string; user_id?: string }
        Relationships: []
      }
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_table: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table?: string
        }
        Relationships: []
      }
      article_reactions: {
        Row: {
          article_id: string
          created_at: string
          kind: string
          user_id: string
        }
        Insert: {
          article_id: string
          created_at?: string
          kind: string
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      article_reads: {
        Row: {
          article_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          article_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          article_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      article_saves: {
        Row: {
          article_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          article_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          publish_at: string
          author_id: string | null
          body: string
          category: string
          created_at: string
          emoji: string
          id: string
          image_url: string | null
          is_published: boolean
          kind: string
          min_age: number
          title: string
          updated_at: string
          wp_id: number | null
        }
        Insert: {
          publish_at?: string
          author_id?: string | null
          body: string
          category?: string
          created_at?: string
          emoji?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          kind?: string
          min_age?: number
          title: string
          updated_at?: string
          wp_id?: number | null
        }
        Update: {
          publish_at?: string
          author_id?: string | null
          body?: string
          category?: string
          created_at?: string
          emoji?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          kind?: string
          min_age?: number
          title?: string
          updated_at?: string
          wp_id?: number | null
        }
        Relationships: []
      }
      birthday_claims: {
        Row: {
          claim_year: number
          created_at: string
          user_id: string
        }
        Insert: {
          claim_year: number
          created_at?: string
          user_id: string
        }
        Update: {
          claim_year?: number
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "birthday_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companions: {
        Row: {
          xp: number
          color: string
          created_at: string
          id: string
          name: string
          outfit: string
          species: string
          user_id: string
        }
        Insert: {
          xp?: number
          color?: string
          created_at?: string
          id?: string
          name: string
          outfit?: string
          species: string
          user_id: string
        }
        Update: {
          xp?: number
          color?: string
          created_at?: string
          id?: string
          name?: string
          outfit?: string
          species?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_prefs: {
        Row: {
          archived: boolean
          conversation_id: string
          last_read_at: string | null
          muted: boolean
          user_id: string
        }
        Insert: {
          archived?: boolean
          conversation_id: string
          last_read_at?: string | null
          muted?: boolean
          user_id: string
        }
        Update: {
          archived?: boolean
          conversation_id?: string
          last_read_at?: string | null
          muted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_prefs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          requested_by: string
          status: string
          user_a: string
          user_b: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          requested_by: string
          status?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          requested_by?: string
          status?: string
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cron_tokens: {
        Row: {
          name: string
          token: string
        }
        Insert: {
          name: string
          token?: string
        }
        Update: {
          name?: string
          token?: string
        }
        Relationships: []
      }
      daily_challenges: {
        Row: {
          challenge_date: string
          created_at: string
          description: string | null
          id: string
          title: string
        }
        Insert: {
          challenge_date: string
          created_at?: string
          description?: string | null
          id?: string
          title: string
        }
        Update: {
          challenge_date?: string
          created_at?: string
          description?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      daily_quotes: {
        Row: {
          author: string | null
          created_at: string
          id: string
          quote_date: string
          text: string
        }
        Insert: {
          author?: string | null
          created_at?: string
          id?: string
          quote_date: string
          text: string
        }
        Update: {
          author?: string | null
          created_at?: string
          id?: string
          quote_date?: string
          text?: string
        }
        Relationships: []
      }
      diary_entries: {
        Row: {
          audio_path: string | null
          body: string | null
          challenge_id: string | null
          created_at: string
          id: string
          photo_path: string | null
          user_id: string
        }
        Insert: {
          audio_path?: string | null
          body?: string | null
          challenge_id?: string | null
          created_at?: string
          id?: string
          photo_path?: string | null
          user_id: string
        }
        Update: {
          audio_path?: string | null
          body?: string | null
          challenge_id?: string | null
          created_at?: string
          id?: string
          photo_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diary_entries_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "daily_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diary_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          need: string | null
          sticker: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          audio_path: string | null
          body: string
          conversation_id: string
          created_at: string
          game_id: string | null
          id: string
          sender_id: string
        }
        Insert: {
          need?: string | null
          sticker?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          audio_path?: string | null
          body: string
          conversation_id: string
          created_at?: string
          game_id?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          need?: string | null
          sticker?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          audio_path?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          game_id?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          created_at: string
          group_id: string
          id: string
          invitee_id: string
          inviter_id: string
          status: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          invitee_id: string
          inviter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          group_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_prefs: {
        Row: {
          archived: boolean
          group_id: string
          muted: boolean
          user_id: string
        }
        Insert: {
          archived?: boolean
          group_id: string
          muted?: boolean
          user_id: string
        }
        Update: {
          archived?: boolean
          group_id?: string
          muted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_prefs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reads: {
        Row: {
          created_at: string
          group_id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reads_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"]
          created_at: string
          created_by: string | null
          description: string | null
          emoji: string | null
          id: string
          is_archived: boolean
          name: string
        }
        Insert: {
          age_group: Database["public"]["Enums"]["age_group"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          emoji?: string | null
          id?: string
          is_archived?: boolean
          name: string
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          emoji?: string | null
          id?: string
          is_archived?: boolean
          name?: string
        }
        Relationships: []
      }
      member_timeouts: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          member_id: string
          reason: string | null
          until: string
        }
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          member_id: string
          reason?: string | null
          until: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          member_id?: string
          reason?: string | null
          until?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_timeouts_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_timeouts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_items: {
        Row: {
          cover_path: string | null
          created_at: string
          created_by: string | null
          description: string
          duration_seconds: number | null
          id: string
          kind: string
          media_path: string
          media_type: string
          min_age: number
          publish_at: string
          title: string
        }
        Insert: {
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds?: number | null
          id?: string
          kind?: string
          media_path: string
          media_type?: string
          min_age?: number
          publish_at?: string
          title: string
        }
        Update: {
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds?: number | null
          id?: string
          kind?: string
          media_path?: string
          media_type?: string
          min_age?: number
          publish_at?: string
          title?: string
        }
        Relationships: []
      }
      member_warnings: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          member_id: string
          message: string
        }
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          member_id: string
          message: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          member_id?: string
          message?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_warnings_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_warnings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_care: {
        Row: {
          action: string
          care_date: string
          created_at: string
          pet_ref: string
          user_id: string
        }
        Insert: {
          action: string
          care_date?: string
          created_at?: string
          pet_ref?: string
          user_id: string
        }
        Update: {
          action?: string
          care_date?: string
          created_at?: string
          pet_ref?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_care_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_games: {
        Row: {
          created_at: string
          game: string
          id: string
          play_date: string
          score: number
          user_id: string
          xp: number
        }
        Insert: {
          created_at?: string
          game: string
          id?: string
          play_date?: string
          score: number
          user_id: string
          xp?: number
        }
        Update: {
          created_at?: string
          game?: string
          id?: string
          play_date?: string
          score?: number
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      pet_lists: {
        Row: {
          created_at: string
          id: string
          pet_ref: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          pet_ref?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pet_ref?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_lists_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_todos: {
        Row: {
          created_at: string
          done: boolean
          id: string
          list_id: string | null
          rewarded: boolean
          title: string
          todo_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          done?: boolean
          id?: string
          list_id?: string | null
          rewarded?: boolean
          title: string
          todo_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          done?: boolean
          id?: string
          list_id?: string | null
          rewarded?: boolean
          title?: string
          todo_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_todos_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "pet_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_todos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pets: {
        Row: {
          active_ref: string
          color: string
          background: string
          created_at: string
          house: string
          name: string
          outfit: string
          species: string
          user_id: string
          xp: number
        }
        Insert: {
          active_ref?: string
          color?: string
          background?: string
          created_at?: string
          house?: string
          name: string
          outfit?: string
          species?: string
          user_id: string
          xp?: number
        }
        Update: {
          active_ref?: string
          color?: string
          background?: string
          created_at?: string
          house?: string
          name?: string
          outfit?: string
          species?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "pets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          need: string | null
          sticker: string | null
          poll_id: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          audio_path: string | null
          author_id: string
          body: string
          created_at: string
          game_id: string | null
          group_id: string
          id: string
          is_hidden: boolean
          mentions: string[]
          reply_to: string | null
        }
        Insert: {
          need?: string | null
          sticker?: string | null
          poll_id?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          audio_path?: string | null
          author_id: string
          body: string
          created_at?: string
          game_id?: string | null
          group_id: string
          id?: string
          is_hidden?: boolean
          mentions?: string[]
          reply_to?: string | null
        }
        Update: {
          need?: string | null
          sticker?: string | null
          poll_id?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          audio_path?: string | null
          author_id?: string
          body?: string
          created_at?: string
          game_id?: string | null
          group_id?: string
          id?: string
          is_hidden?: boolean
          mentions?: string[]
          reply_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          daily_reminder: boolean
          reminder_hour: number
          reminded_on: string | null
          is_parent: boolean
          is_teacher: boolean
          is_partner: boolean
          studio_role: string | null
          also_parent: boolean
          quiet_end: number | null
          quiet_start: number | null
          age_group: Database["public"]["Enums"]["age_group"]
          allow_calls: boolean
          allow_messages: boolean
          avatar_url: string | null
          bio: string | null
          birthdate: string | null
          created_at: string
          display_name: string
          id: string
          is_private: boolean
          username: string | null
        }
        Insert: {
          daily_reminder?: boolean
          reminder_hour?: number
          reminded_on?: string | null
          is_parent?: boolean
          is_teacher?: boolean
          is_partner?: boolean
          studio_role?: string | null
          also_parent?: boolean
          quiet_end?: number | null
          quiet_start?: number | null
          age_group?: Database["public"]["Enums"]["age_group"]
          allow_calls?: boolean
          allow_messages?: boolean
          avatar_url?: string | null
          bio?: string | null
          birthdate?: string | null
          created_at?: string
          display_name?: string
          id: string
          is_private?: boolean
          username?: string | null
        }
        Update: {
          daily_reminder?: boolean
          reminder_hour?: number
          reminded_on?: string | null
          is_parent?: boolean
          is_teacher?: boolean
          is_partner?: boolean
          studio_role?: string | null
          also_parent?: boolean
          quiet_end?: number | null
          quiet_start?: number | null
          age_group?: Database["public"]["Enums"]["age_group"]
          allow_calls?: boolean
          allow_messages?: boolean
          avatar_url?: string | null
          bio?: string | null
          birthdate?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_private?: boolean
          username?: string | null
        }
        Relationships: []
      }
      public_messages: {
        Row: {
          body: string
          created_at: string
          email: string
          id: string
          name: string
          organisation: string | null
          sender_type: string
          status: string
        }
        Insert: {
          body: string
          created_at?: string
          email: string
          id?: string
          name: string
          organisation?: string | null
          sender_type?: string
          status?: string
        }
        Update: {
          body?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          organisation?: string | null
          sender_type?: string
          status?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          age: number | null
          kind: string
          created_at: string
          email: string
          id: string
          mailed_at: string | null
          parent_ok: boolean
          source: string | null
          store: string
        }
        Insert: {
          age: number | null
          kind?: string
          created_at?: string
          email: string
          id?: string
          mailed_at?: string | null
          parent_ok?: boolean
          source?: string | null
          store: string
        }
        Update: {
          age?: number | null
          kind?: string
          created_at?: string
          email?: string
          id?: string
          mailed_at?: string | null
          parent_ok?: boolean
          source?: string | null
          store?: string
        }
        Relationships: []
      }
      group_checkins: {
        Row: { group_id: string; user_id: string; week: string; mood: string; created_at: string }
        Insert: { group_id: string; user_id: string; week: string; mood: string; created_at?: string }
        Update: { group_id?: string; user_id?: string; week?: string; mood?: string; created_at?: string }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          message_id: string | null
          post_id: string | null
          reason: string
          reporter_id: string
          reported_user: string | null
          responded_at: string | null
          responded_by: string | null
          response: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          reason: string
          reporter_id: string
          reported_user?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          reason?: string
          reporter_id?: string
          reported_user?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_responded_by_fkey"
            columns: ["responded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      safety_alerts: {
        Row: {
          kind: string
          author_id: string | null
          created_at: string
          excerpt: string
          handled_at: string | null
          handled_by: string | null
          id: string
          ref_id: string
          source: string
          status: string
        }
        Insert: {
          kind?: string
          author_id?: string | null
          created_at?: string
          excerpt: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          ref_id: string
          source: string
          status?: string
        }
        Update: {
          kind?: string
          author_id?: string | null
          created_at?: string
          excerpt?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          ref_id?: string
          source?: string
          status?: string
        }
        Relationships: []
      }
      shop_returns: {
        Row: {
          contact_email: string
          created_at: string
          id: string
          note: string | null
          order_id: string
          reason: string
          refund_cents: number | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          contact_email: string
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          reason?: string
          refund_cents?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          contact_email?: string
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          reason?: string
          refund_cents?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_orders: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          kind: string
          points: number
          product: string
          product_id: string | null
          ship_city: string
          ship_name: string
          ship_postcode: string
          ship_street: string
          status: string
          stripe_session_id: string | null
          tier: string | null
          tracking_code: string | null
          user_id: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          id?: string
          kind: string
          points?: number
          product?: string
          product_id?: string | null
          ship_city: string
          ship_name: string
          ship_postcode: string
          ship_street: string
          status?: string
          stripe_session_id?: string | null
          tier?: string | null
          tracking_code?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          kind?: string
          points?: number
          product?: string
          product_id?: string | null
          ship_city?: string
          ship_name?: string
          ship_postcode?: string
          ship_street?: string
          status?: string
          stripe_session_id?: string | null
          tier?: string | null
          tracking_code?: string | null
          user_id?: string
        }
        Relationships: []
      }
      shop_products: {
        Row: {
          category: string
          cost_cents: number
          created_at: string
          description: string
          emoji: string
          id: string
          is_active: boolean
          kind: string
          name: string
          profit_cents: number
          sort: number
        }
        Insert: {
          category?: string
          cost_cents?: number
          created_at?: string
          description?: string
          emoji?: string
          id: string
          is_active?: boolean
          kind?: string
          name: string
          profit_cents?: number
          sort?: number
        }
        Update: {
          category?: string
          cost_cents?: number
          created_at?: string
          description?: string
          emoji?: string
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          profit_cents?: number
          sort?: number
        }
        Relationships: []
      }
      story_plans: {
        Row: {
          article_id: string | null
          category: string
          created_at: string
          created_by: string | null
          emoji: string
          id: string
          planned_date: string | null
          published_at: string | null
          sort: number
          status: string
          teaser: string | null
          title: string
          updated_at: string
        }
        Insert: {
          article_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          emoji?: string
          id?: string
          planned_date?: string | null
          published_at?: string | null
          sort?: number
          status?: string
          teaser?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          article_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          emoji?: string
          id?: string
          planned_date?: string | null
          published_at?: string | null
          sort?: number
          status?: string
          teaser?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      story_submissions: {
        Row: {
          body: string
          category: string
          created_at: string
          contact_email: string | null
          id: string
          may_publish: boolean
          pen_name: string | null
          status: string
          title: string
          user_id: string
        }
        Insert: {
          body: string
          category?: string
          created_at?: string
          contact_email?: string | null
          id?: string
          may_publish?: boolean
          pen_name?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          contact_email?: string | null
          id?: string
          may_publish?: boolean
          pen_name?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_votes: {
        Row: {
          created_at: string
          plan_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          plan_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          plan_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          parent_confirmed_at: string | null
          terms_accepted_at: string
          terms_version: string
          user_id: string
        }
        Insert: {
          parent_confirmed_at?: string | null
          terms_accepted_at?: string
          terms_version: string
          user_id: string
        }
        Update: {
          parent_confirmed_at?: string | null
          terms_accepted_at?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_ids: { Args: never; Returns: string[] }
      group_checkin_totals: {
        Args: { _group: string; _week: string }
        Returns: { mood: string; total: number }[]
      }
      join_waitlist: {
        Args:
          | { _email: string; _age: number; _store: string; _parent_ok: boolean; _source?: string }
          | { _email: string; _age: number | null; _store: string; _parent_ok: boolean; _source: string; _kind: string }
        Returns: boolean
      }
      waitlist_count: { Args: never; Returns: number }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      staff_list: {
        Args: never
        Returns: { user_id: string; display_name: string; username: string | null; roles: string[] }[]
      }
      set_moderator: { Args: { _username: string; _on: boolean }; Returns: string }
      answer_admin_message: { Args: { _message: string; _reply?: string }; Returns: string }
      mark_admin_replies_seen: { Args: never; Returns: undefined }
      schedule_admin_news_push: { Args: { site_url: string }; Returns: number }
      admin_news: {
        Args: { _days?: number }
        Returns: { created_at: string; detail: string; kind: string; ref_id: string; title: string }[]
      }
      article_reaction_counts: {
        Args: never
        Returns: { article_id: string; herkenbaar: number; knuffel: number; sterk: number }[]
      }
      can_access_group: { Args: { _group: string }; Returns: boolean }
      care_per_pet: { Args: never; Returns: boolean }
      pioneer_places_left: { Args: never; Returns: number }
      can_call: { Args: { _conv: string }; Returns: boolean }
      can_open_media: { Args: { _path: string }; Returns: boolean }
      create_group: { Args: { _name: string; _description: string; _emoji: string }; Returns: string }
      update_my_group: { Args: { _group: string; _name: string; _description: string; _emoji: string }; Returns: undefined }
      close_my_group: { Args: { _group: string }; Returns: undefined }
      can_see_dm: { Args: { _message: string }; Returns: boolean }
      create_poll: { Args: { _group: string; _question: string; _options: string[] }; Returns: string }
      send_compliment: { Args: { _to: string; _compliment: number }; Returns: undefined }
      my_compliments: { Args: never; Returns: { id: string; compliment: number; created_at: string }[] }
      checkin_group_challenge: { Args: { _group: string }; Returns: undefined }
      claim_group_challenge: { Args: { _group: string }; Returns: number }
      my_badge_stats: { Args: never; Returns: Json }
      add_song_tip: { Args: { _title: string; _artist: string; _url: string }; Returns: string }
      can_see_song_tip: { Args: { _tip: string }; Returns: boolean }
      is_music_url: { Args: { _url: string }; Returns: boolean }
      ask_question: { Args: { _body: string }; Returns: string }
      answer_question: { Args: { _question: string; _answer: string; _publish: boolean }; Returns: undefined }
      question_wall: { Args: never; Returns: { id: string; body: string; answer: string; answered_at: string; coach: string | null }[] }
      write_letter: { Args: { _body: string; _months: number }; Returns: string }
      my_letters: { Args: never; Returns: { id: string; body: string | null; open_at: string; opened_at: string | null; created_at: string }[] }
      open_letter: { Args: { _letter: string }; Returns: undefined }
      event_counts: { Args: never; Returns: { event_id: string; going: number }[] }
      become_parent: { Args: never; Returns: undefined }
      become_teacher: { Args: { _code: string }; Returns: string }
      my_assignments: {
        Args: never
        Returns: { id: string; brand: string; invite_status: string; invited_at: string; status: string; mine: boolean; org_type: string; city: string; province: string | null; contact_ways: string[]; question: string | null; organisation: string | null; contact_name: string | null; contact_role: string | null; email: string | null; phone: string | null; lead_id: string | null; answer_before: string; contact_before: string | null; contacted_at: string | null; expected_value: number | null; from_lead: boolean }[]
      }
      accept_assignment: { Args: { _id: string }; Returns: string }
      become_studio: { Args: { _role: string; _name: string; _birthdate?: string | null }; Returns: string }
      studio_ok: { Args: { _user: string; _role: string }; Returns: boolean }
      studio_open_listings: {
        Args: never
        Returns: { id: string; category: string; title: string; description: string; tasks: string; for_whom: string; where_mode: string; city: string; province: string | null; starts_on: string | null; ends_on: string | null; spots: number; pay_type: string; pay_amount: number | null; pay_note: string; skills: string[]; youth_goals: string[]; youth_link: string; created_at: string; min_age: number; max_age: number; org_name: string; org_kind: string; org_city: string; org_website: string | null; my_status: string | null; invited: boolean; invite_id: string | null; invite_message: string | null; pay_hours: number | null; pay_when: string; cancel_terms: string }[]
      }
      studio_apply: {
        Args: { _listing: string; _motivation: string; _examples: string[]; _share_ok: boolean; _pay_response?: string; _proposed?: number | null; _question?: string | null }
        Returns: string
      }
      studio_reply: { Args: { _application: string; _reply: string }; Returns: undefined }
      studio_agree: {
        Args: { _match: string; _amount: number | null; _pay_type: string; _pay_when: string; _work_terms: string; _cancel_terms: string }
        Returns: string
      }
      studio_min_hourly: { Args: { _age: number }; Returns: number }
      my_studio_applications: {
        Args: never
        Returns: { id: string; status: string; created_at: string; listing_id: string; listing_title: string; listing_status: string; category: string; org_name: string; pay_response: string; proposed_amount: number | null; question: string | null; org_reply: string | null }[]
      }
      studio_withdraw: { Args: { _application: string }; Returns: undefined }
      studio_decline_invite: { Args: { _invite: string }; Returns: undefined }
      studio_talent_cards: { Args: never; Returns: { user_id: string; display_name: string; age: number; city: string; province: string | null; travel: string; categories: string[]; skills: string[]; about: string; experience: string; availability: string; rate_wish: string; portfolio: string[] }[] }
      studio_invite: { Args: { _listing: string; _talent: string; _message: string }; Returns: undefined }
      studio_applicants: {
        Args: { _listing: string }
        Returns: { id: string; status: string; motivation: string; examples: string[]; created_at: string; talent_id: string; display_name: string; age: number; city: string; province: string | null; travel: string; categories: string[]; skills: string[]; about: string; experience: string; availability: string; rate_wish: string; portfolio: string[] ; pay_response: string; proposed_amount: number | null; question: string | null; org_reply: string | null }[]
      }
      studio_decide: { Args: { _application: string; _choose: boolean; _note: string }; Returns: undefined }
      my_studio_matches: {
        Args: never
        Returns: { id: string; status: string; listing_id: string; listing_title: string; category: string; created_at: string; other_name: string; other_email: string | null; other_phone: string | null; agreed_amount: number | null; admin_note: string | null; pay_type: string | null; pay_when: string | null; work_terms: string; cancel_terms: string; i_agreed: boolean; other_agreed: boolean; talent_age: number }[]
      }
      studio_report: { Args: { _type: string; _target: string; _reason: string; _details: string }; Returns: undefined }
      studio_admin_review: { Args: { _kind: string; _id: string; _decision: string; _note: string | null }; Returns: string }
      studio_admin_match: { Args: { _id: string; _status: string; _amount: number | null; _note: string | null }; Returns: undefined }
      studio_admin_emails: { Args: never; Returns: { user_id: string; email: string }[] }
      is_basis_trained: { Args: { _user: string }; Returns: boolean }
      is_certified: { Args: { _user: string }; Returns: boolean }
      complete_training_lesson: { Args: { _level: string; _lesson: string }; Returns: string[] }
      complete_training_practice: { Args: { _task: string }; Returns: string[] }
      start_training_quiz: { Args: { _level: string }; Returns: { questions: string[]; started_at: string }[] }
      submit_training_quiz: {
        Args: { _level: string; _answers: Json }
        Returns: { score: number; right_answers: number; passed: boolean; certified: boolean }[]
      }
      admin_approve_training: { Args: { _user: string; _ok: boolean }; Returns: undefined }
      admin_add_payment: { Args: { _lead: string; _base: number; _label: string }; Returns: number }
      admin_assignment_from_lead: { Args: { _lead: string; _ways: string[]; _expected: number | null; _question: string | null }; Returns: string }
      mark_assignment_contacted: { Args: { _id: string }; Returns: undefined }
      sweep_assignments: { Args: never; Returns: undefined }
      my_assignment_stats: {
        Args: never
        Returns: { invited: number; accepted: number; declined: number; lapsed: number; returned: number; conversations: number; customers: number }[]
      }
      decline_assignment: { Args: { _id: string }; Returns: undefined }
      admin_rematch_assignment: { Args: { _id: string }; Returns: number }
      trial_signup: {
        Args: { _email: string; _name: string; _organisation: string; _org_type: string; _contact_ok: boolean; _ref: string | null }
        Returns: string
      }
      admin_license_teachers: {
        Args: never
        Returns: { user_id: string; license_id: string; name: string; created_at: string }[]
      }
      admin_unlink_teacher: { Args: { _user: string }; Returns: undefined }
      become_partner: { Args: { _code: string }; Returns: string }
      submit_school_intake: {
        Args: { _organisation: string; _org_type: string; _city: string; _contact_name: string; _contact_role: string; _email: string; _phone: string; _preferred: string; _answers: Json; _advice: string; _notes: string; _via: string | null; _privacy: boolean; _ref?: string | null; _contact_ways?: string[] | null; _province?: string | null; _share_ok?: boolean }
        Returns: undefined
      }
      is_active_partner: { Args: { _user: string }; Returns: boolean }
      apply_partner: {
        Args: { _name: string; _email: string; _phone: string; _city: string; _hours: string; _motivation: string; _brands: string[]; _quiz: Json; _adult: boolean; _privacy: boolean }
        Returns: undefined
      }
      set_teacher_levels: { Args: { _levels: string[] }; Returns: string[] }
      new_account_wait_days: { Args: never; Returns: number }
      teacher_testers_ready: { Args: never; Returns: boolean }
      is_ambassador: { Args: { _user: string }; Returns: boolean }
      add_ambassador: { Args: { _username: string; _referred_by?: string }; Returns: string }
      set_ambassador_active: { Args: { _user: string; _active: boolean }; Returns: undefined }
      agree_ambassador_terms: { Args: never; Returns: string }
      review_submission: { Args: { _id: string; _ok: boolean }; Returns: undefined }
      my_ambassador_stats: { Args: never; Returns: Json }
      set_hall_of_fame: { Args: { _on: boolean }; Returns: boolean }
      ambassador_photos_ready: { Args: never; Returns: boolean }
      ambassador_tasks_planned: { Args: never; Returns: number }
      points_per_signup: { Args: never; Returns: number }
      points_per_challenge: { Args: never; Returns: number }
      my_exclusive_unlocks: { Args: never; Returns: Json }
      set_ambassador_rewards: { Args: { _live: boolean }; Returns: boolean }
      set_pioneers_open: { Args: { _open: boolean }; Returns: boolean }
      mark_active: { Args: never; Returns: undefined }
      claim_referral: { Args: { _source: string }; Returns: boolean }
      hall_of_fame: {
        Args: never
        Returns: { display_name: string; avatar_url: string | null; since: string; points: number }[]
      }
      ambassador_overview: {
        Args: never
        Returns: { user_id: string; username: string | null; display_name: string; code: string; active: boolean; agreed_at: string | null; signups: number; active_week: number; recruits: number; recruits_started: number; tasks_done: number; referred_by: string | null; pending: number }[]
      }
      buddy_status: { Args: never; Returns: Json }
      buddy_stats: { Args: never; Returns: Json }
      parent_portal_stats: { Args: never; Returns: Json }
      buddy_take_turn: { Args: { _user: string }; Returns: number }
      buddy_cleanup: { Args: { _user: string }; Returns: undefined }
      buddy_suggestions: { Args: never; Returns: { user_id: string; display_name: string; username: string | null; avatar_url: string | null; shared: string[] }[] }
      censor: { Args: { _text: string }; Returns: string }
      theme_showcase: { Args: { _theme: string }; Returns: { id: string; kind: string; body: string | null; image_path: string | null; maker: string | null; created_at: string }[] }
      is_coach: { Args: { _user: string }; Returns: boolean }
      add_coach: { Args: { _username: string; _title: string }; Returns: string }
      coach_questions: { Args: never; Returns: { id: string; body: string; age_group: Database["public"]["Enums"]["age_group"]; status: string; answer: string | null; published: boolean; answered_by_name: string | null; created_at: string }[] }
      start_chat_game: { Args: { _game: string; _group: string | null; _conv: string | null; _state: Json; _body: string }; Returns: Json }
      join_chat_game: { Args: { _game: string }; Returns: { conversation_id: string | null; created_at: string; created_by: string; game: string; group_id: string | null; id: string; moves: number; players: string[]; state: Json; status: string; turn: string | null; updated_at: string; winner: string | null } }
      chat_game_move: { Args: { _game: string; _moves: number; _state: Json; _again: boolean; _finished: boolean; _winner: number | null }; Returns: { conversation_id: string | null; created_at: string; created_by: string; game: string; group_id: string | null; id: string; moves: number; players: string[]; state: Json; status: string; turn: string | null; updated_at: string; winner: string | null } }
      stop_chat_game: { Args: { _game: string }; Returns: { conversation_id: string | null; created_at: string; created_by: string; game: string; group_id: string | null; id: string; moves: number; players: string[]; state: Json; status: string; turn: string | null; updated_at: string; winner: string | null } }
      can_play_in: { Args: { _group: string | null; _conv: string | null }; Returns: boolean }
      request_return: { Args: { _order: string; _reason: string; _email: string }; Returns: string }
      set_return_status: { Args: { _return: string; _status: string; _note?: string }; Returns: string }
      impact_stats: { Args: never; Returns: Json }
      reset_impact: { Args: never; Returns: string }
      claim_push_token: { Args: { _token: string }; Returns: undefined }
      needs_care: { Args: { _text: string }; Returns: boolean }
      can_message: { Args: { _other: string }; Returns: boolean }
      can_use_community: { Args: never; Returns: boolean }
      claim_birthday_bonus: { Args: never; Returns: number }
      claim_free_item: {
        Args: {
          _city: string
          _name: string
          _postcode: string
          _street: string
        }
        Returns: string
      }
      conv_other: { Args: { _conv: string }; Returns: string }
      dm_other_read_at: { Args: { _conv: string }; Returns: string }
      finish_pet_game: {
        Args: { _game: string; _score: number }
        Returns: number
      }
      free_items_available: { Args: never; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_member: { Args: { _group: string }; Returns: boolean }
      is_owner: { Args: { _user_id: string }; Returns: boolean }
      is_timed_out: { Args: { _user_id: string }; Returns: boolean }
      my_age: { Args: never; Returns: number }
      my_age_group: {
        Args: never
        Returns: Database["public"]["Enums"]["age_group"]
      }
      my_dm_unread: {
        Args: never
        Returns: {
          conversation_id: string
          unread: number
        }[]
      }
      my_group_unread: {
        Args: never
        Returns: {
          group_id: string
          unread: number
        }[]
      }
      post_group: { Args: { _post: string }; Returns: string }
      refresh_age_groups: { Args: never; Returns: undefined }
      respond_group_invite: {
        Args: { p_accept: boolean; p_invite: string }
        Returns: string
      }
      respond_report: {
        Args: { _action: string; _report: string; _response?: string }
        Returns: string
      }
      story_board: {
        Args: never
        Returns: {
          article_id: string | null
          category: string
          emoji: string
          id: string
          planned_date: string | null
          published_at: string | null
          sort: number
          status: string
          teaser: string | null
          title: string
          voted: boolean
          votes: number
        }[]
      }
      story_is_planned: { Args: { _plan: string }; Returns: boolean }
      today_challenge: {
        Args: never
        Returns: {
          challenge_date: string
          created_at: string
          description: string | null
          id: string
          title: string
        }[]
      }
    }
    Enums: {
      age_group: "junior" | "senior" | "adult"
      app_role: "admin" | "moderator" | "user" | "owner"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      age_group: ["junior", "senior", "adult"],
      app_role: ["admin", "moderator", "user", "owner"],
    },
  },
} as const
