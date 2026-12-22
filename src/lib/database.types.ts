export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      invoices: {
        Row: {
          id: string
          owner_id: string
          invoice_number: string
          issue_date: string
          due_date: string
          project_title: string
          project_subtitle: string
          customer_name: string
          customer_address: string
          customer_company_id: string
          customer_tax_id: string
          contact_name: string
          contact_email: string
          contact_phone: string
          status: "draft" | "issued" | "paid" | "overdue" | "cancelled"
          paid_at: string | null
          total_amount: number
          currency: string
          exported_at: string | null
          export_count: number
          last_reminded_at: string | null
          hidden_at: string | null
          sent_at: string | null
          google_drive_file_id: string | null
          gmail_draft_id: string | null
          gmail_message_key: string | null
          google_account: string | null
          crm_job_id: string | null
          crm_start_date: string | null
          crm_planned_work: string | null
          crm_import_source: "calendar" | "email" | null
          crm_evidence_ref: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          invoice_number: string
          issue_date: string
          due_date: string
          project_title?: string
          project_subtitle?: string
          customer_name?: string
          customer_address?: string
          customer_company_id?: string
          customer_tax_id?: string
          contact_name?: string
          contact_email?: string
          contact_phone?: string
          status?: "draft" | "issued" | "paid" | "overdue" | "cancelled"
          paid_at?: string | null
          total_amount?: number
          currency?: string
          exported_at?: string | null
          export_count?: number
          last_reminded_at?: string | null
          hidden_at?: string | null
          sent_at?: string | null
          google_drive_file_id?: string | null
          gmail_draft_id?: string | null
          gmail_message_key?: string | null
          google_account?: string | null
          crm_job_id?: string | null
          crm_start_date?: string | null
          crm_planned_work?: string | null
          crm_import_source?: "calendar" | "email" | null
          crm_evidence_ref?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          invoice_number?: string
          issue_date?: string
          due_date?: string
          project_title?: string
          project_subtitle?: string
          customer_name?: string
          customer_address?: string
          customer_company_id?: string
          customer_tax_id?: string
          contact_name?: string
          contact_email?: string
          contact_phone?: string
          status?: "draft" | "issued" | "paid" | "overdue" | "cancelled"
          paid_at?: string | null
          total_amount?: number
          currency?: string
          exported_at?: string | null
          export_count?: number
          last_reminded_at?: string | null
          hidden_at?: string | null
          sent_at?: string | null
          google_drive_file_id?: string | null
          gmail_draft_id?: string | null
          gmail_message_key?: string | null
          google_account?: string | null
          crm_job_id?: string | null
          crm_start_date?: string | null
          crm_planned_work?: string | null
          crm_import_source?: "calendar" | "email" | null
          crm_evidence_ref?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_lines: {
        Row: {
          id: string
          invoice_id: string
          owner_id: string
          description: string
          quantity: number
          unit_price: number
          unit_label: string
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          invoice_id: string
          owner_id: string
          description: string
          quantity?: number
          unit_price?: number
          unit_label?: string
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          invoice_id?: string
          owner_id?: string
          description?: string
          quantity?: number
          unit_price?: number
          unit_label?: string
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      price_item_usage: {
        Row: { owner_id: string; price_item_id: string; usage_count: number; updated_at: string }
        Insert: { owner_id: string; price_item_id: string; usage_count?: number; updated_at?: string }
        Update: { owner_id?: string; price_item_id?: string; usage_count?: number; updated_at?: string }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          id: string
          owner_id: string
          invoice_id: string | null
          source: string
          source_transaction_id: string | null
          account_iban: string | null
          counterparty_account: string | null
          counterparty_name: string | null
          booked_at: string
          amount: number
          currency: string
          variable_symbol: string | null
          message: string | null
          raw_data: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          invoice_id?: string | null
          source?: string
          source_transaction_id?: string | null
          account_iban?: string | null
          counterparty_account?: string | null
          counterparty_name?: string | null
          booked_at: string
          amount: number
          currency?: string
          variable_symbol?: string | null
          message?: string | null
          raw_data?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          invoice_id?: string | null
          source?: string
          source_transaction_id?: string | null
          account_iban?: string | null
          counterparty_account?: string | null
          counterparty_name?: string | null
          booked_at?: string
          amount?: number
          currency?: string
          variable_symbol?: string | null
          message?: string | null
          raw_data?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: {
      increment_price_item_usage: { Args: { p_item_id: string }; Returns: number }
      create_crm_invoice_draft: {
        Args: { p_job_id: string; p_start_date: string; p_title: string; p_location: string; p_planned_work: string }
        Returns: string | null
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
