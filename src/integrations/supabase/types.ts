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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      acceleration_tests: {
        Row: {
          created_at: string
          gps_accuracy: number | null
          id: number
          time_seconds: number
          user_id: number | null
          vehicle_display: string
          vehicle_id: number | null
        }
        Insert: {
          created_at?: string
          gps_accuracy?: number | null
          id?: number
          time_seconds: number
          user_id?: number | null
          vehicle_display: string
          vehicle_id?: number | null
        }
        Update: {
          created_at?: string
          gps_accuracy?: number | null
          id?: number
          time_seconds?: number
          user_id?: number | null
          vehicle_display?: string
          vehicle_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "acceleration_tests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acceleration_tests_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_drafts: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          kind: string
          payload: Json
          step: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          kind: string
          payload?: Json
          step?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          kind?: string
          payload?: Json
          step?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_installs: {
        Row: {
          app_version: string | null
          auth_user_id: string | null
          build_number: string | null
          created_at: string
          device_id: string
          device_model: string | null
          first_open_at: string
          id: string
          last_open_at: string
          locale: string | null
          open_count: number
          os_version: string | null
          platform: string
          updated_at: string
        }
        Insert: {
          app_version?: string | null
          auth_user_id?: string | null
          build_number?: string | null
          created_at?: string
          device_id: string
          device_model?: string | null
          first_open_at?: string
          id?: string
          last_open_at?: string
          locale?: string | null
          open_count?: number
          os_version?: string | null
          platform: string
          updated_at?: string
        }
        Update: {
          app_version?: string | null
          auth_user_id?: string | null
          build_number?: string | null
          created_at?: string
          device_id?: string
          device_model?: string | null
          first_open_at?: string
          id?: string
          last_open_at?: string
          locale?: string | null
          open_count?: number
          os_version?: string | null
          platform?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      carregados_crawl_queue: {
        Row: {
          attempts: number
          created_at: string
          error_message: string | null
          extracted_payload: Json | null
          http_status: number | null
          id: number
          last_attempt_at: string | null
          station_id: number | null
          status: string
          updated_at: string
          url: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          extracted_payload?: Json | null
          http_status?: number | null
          id?: number
          last_attempt_at?: string | null
          station_id?: number | null
          status?: string
          updated_at?: string
          url: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          extracted_payload?: Json | null
          http_status?: number | null
          id?: number
          last_attempt_at?: string | null
          station_id?: number | null
          status?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      carregados_sync_tiles: {
        Row: {
          created_at: string
          cycle: number
          east: number
          id: number
          last_scanned_at: string | null
          last_total: number | null
          north: number
          south: number
          status: string
          west: number
        }
        Insert: {
          created_at?: string
          cycle?: number
          east: number
          id?: number
          last_scanned_at?: string | null
          last_total?: number | null
          north: number
          south: number
          status?: string
          west: number
        }
        Update: {
          created_at?: string
          cycle?: number
          east?: number
          id?: number
          last_scanned_at?: string | null
          last_total?: number | null
          north?: number
          south?: number
          status?: string
          west?: number
        }
        Relationships: []
      }
      charging_station_reviews: {
        Row: {
          comment: string | null
          created_at: string
          defect_type: string | null
          has_defect: boolean
          id: number
          rating: number
          session_id: string
          station_id: number
          status: string
          user_id: number | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          defect_type?: string | null
          has_defect?: boolean
          id?: number
          rating: number
          session_id: string
          station_id: number
          status?: string
          user_id?: number | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          defect_type?: string | null
          has_defect?: boolean
          id?: number
          rating?: number
          session_id?: string
          station_id?: number
          status?: string
          user_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "charging_station_reviews_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "charging_stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charging_station_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      charging_stations: {
        Row: {
          address: string
          city: string
          connector_type: string
          created_at: string
          description: string | null
          external_id: string | null
          hours: string | null
          id: number
          is_public: boolean
          is_verified: boolean
          last_synced_at: string | null
          last_verified_at: string | null
          lat: number | null
          lng: number | null
          local_type: string | null
          name: string
          network: string | null
          ocm_id: string | null
          phone: string | null
          power_kw: number
          price_per_hour: number | null
          price_per_kwh: number | null
          price_type: string
          rating_avg: number | null
          rating_count: number
          source: string | null
          state: string
          status: string
          submitted_by: string | null
          submitted_by_type: string
          updated_at: string
          whatsapp: string | null
          workshop_id: number | null
        }
        Insert: {
          address: string
          city: string
          connector_type: string
          created_at?: string
          description?: string | null
          external_id?: string | null
          hours?: string | null
          id?: number
          is_public?: boolean
          is_verified?: boolean
          last_synced_at?: string | null
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          local_type?: string | null
          name: string
          network?: string | null
          ocm_id?: string | null
          phone?: string | null
          power_kw: number
          price_per_hour?: number | null
          price_per_kwh?: number | null
          price_type?: string
          rating_avg?: number | null
          rating_count?: number
          source?: string | null
          state: string
          status?: string
          submitted_by?: string | null
          submitted_by_type?: string
          updated_at?: string
          whatsapp?: string | null
          workshop_id?: number | null
        }
        Update: {
          address?: string
          city?: string
          connector_type?: string
          created_at?: string
          description?: string | null
          external_id?: string | null
          hours?: string | null
          id?: number
          is_public?: boolean
          is_verified?: boolean
          last_synced_at?: string | null
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          local_type?: string | null
          name?: string
          network?: string | null
          ocm_id?: string | null
          phone?: string | null
          power_kw?: number
          price_per_hour?: number | null
          price_per_kwh?: number | null
          price_type?: string
          rating_avg?: number | null
          rating_count?: number
          source?: string | null
          state?: string
          status?: string
          submitted_by?: string | null
          submitted_by_type?: string
          updated_at?: string
          whatsapp?: string | null
          workshop_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "charging_stations_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: number
          obd_report_json: Json | null
          obd_snapshot_json: Json | null
          read_at: string | null
          sender_id: number
          thread_id: number
        }
        Insert: {
          content: string
          created_at?: string
          id?: number
          obd_report_json?: Json | null
          obd_snapshot_json?: Json | null
          read_at?: string | null
          sender_id: number
          thread_id: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: number
          obd_report_json?: Json | null
          obd_snapshot_json?: Json | null
          read_at?: string | null
          sender_id?: number
          thread_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          id: number
          last_message_at: string
          listing_id: number | null
          listing_image: string | null
          listing_title: string | null
          user1_id: number
          user2_id: number
        }
        Insert: {
          created_at?: string
          id?: number
          last_message_at?: string
          listing_id?: number | null
          listing_image?: string | null
          listing_title?: string | null
          user1_id: number
          user2_id: number
        }
        Update: {
          created_at?: string
          id?: number
          last_message_at?: string
          listing_id?: number | null
          listing_image?: string | null
          listing_title?: string | null
          user1_id?: number
          user2_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_user1_id_fkey"
            columns: ["user1_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_threads_user2_id_fkey"
            columns: ["user2_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      classified_cache: {
        Row: {
          cached_at: string
          data: Json
          wp_id: number
        }
        Insert: {
          cached_at?: string
          data: Json
          wp_id: number
        }
        Update: {
          cached_at?: string
          data?: Json
          wp_id?: number
        }
        Relationships: []
      }
      community_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          comments_count: number
          content: string
          created_at: string
          id: string
          image_url: string | null
          likes_count: number
          model_id: number | null
          post_type: string
          tags: string[]
          title: string | null
          updated_at: string
        }
        Insert: {
          author_id: string
          comments_count?: number
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          likes_count?: number
          model_id?: number | null
          post_type?: string
          tags?: string[]
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          comments_count?: number
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          likes_count?: number
          model_id?: number | null
          post_type?: string
          tags?: string[]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      community_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          updated_at: string
          user_id: string
          vehicle_model_id: number | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          updated_at?: string
          user_id: string
          vehicle_model_id?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          updated_at?: string
          user_id?: string
          vehicle_model_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "community_profiles_vehicle_model_id_fkey"
            columns: ["vehicle_model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_email_state: {
        Row: {
          conversation_key: string
          first_email_sent_at: string
        }
        Insert: {
          conversation_key: string
          first_email_sent_at?: string
        }
        Update: {
          conversation_key?: string
          first_email_sent_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          id: number
          title: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: number
          title: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          title?: string
          user_id?: string | null
        }
        Relationships: []
      }
      crm_lead_log: {
        Row: {
          buyer_email: string | null
          created_at: string
          error: string | null
          id: number
          listing_id: number | null
          listing_message_id: number | null
          recipient_email: string
          status: string
          subject: string | null
          user_id: string
        }
        Insert: {
          buyer_email?: string | null
          created_at?: string
          error?: string | null
          id?: number
          listing_id?: number | null
          listing_message_id?: number | null
          recipient_email: string
          status: string
          subject?: string | null
          user_id: string
        }
        Update: {
          buyer_email?: string | null
          created_at?: string
          error?: string | null
          id?: number
          listing_id?: number | null
          listing_message_id?: number | null
          recipient_email?: string
          status?: string
          subject?: string | null
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      ev_specs_cache: {
        Row: {
          brand: string
          cache_key: string
          created_at: string
          model: string
          source: string
          specs: Json
          updated_at: string
          year: number | null
        }
        Insert: {
          brand: string
          cache_key: string
          created_at?: string
          model: string
          source?: string
          specs: Json
          updated_at?: string
          year?: number | null
        }
        Update: {
          brand?: string
          cache_key?: string
          created_at?: string
          model?: string
          source?: string
          specs?: Json
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      external_listings: {
        Row: {
          brand: string | null
          cidade: string | null
          color: string | null
          created_at: string
          id: number
          images: Json
          km: number | null
          model: string | null
          owner_email: string
          owner_wp_user_id: number | null
          permalink: string | null
          price: number | null
          raw_payload: Json | null
          sistema: string | null
          slug: string | null
          source: string
          status: string
          synced_at: string
          thumbnail: string | null
          title: string
          updated_at: string
          wp_id: number
          year: string | null
        }
        Insert: {
          brand?: string | null
          cidade?: string | null
          color?: string | null
          created_at?: string
          id?: number
          images?: Json
          km?: number | null
          model?: string | null
          owner_email: string
          owner_wp_user_id?: number | null
          permalink?: string | null
          price?: number | null
          raw_payload?: Json | null
          sistema?: string | null
          slug?: string | null
          source?: string
          status?: string
          synced_at?: string
          thumbnail?: string | null
          title: string
          updated_at?: string
          wp_id: number
          year?: string | null
        }
        Update: {
          brand?: string | null
          cidade?: string | null
          color?: string | null
          created_at?: string
          id?: number
          images?: Json
          km?: number | null
          model?: string | null
          owner_email?: string
          owner_wp_user_id?: number | null
          permalink?: string | null
          price?: number | null
          raw_payload?: Json | null
          sistema?: string | null
          slug?: string | null
          source?: string
          status?: string
          synced_at?: string
          thumbnail?: string | null
          title?: string
          updated_at?: string
          wp_id?: number
          year?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: number
          session_id: string | null
          user_id: number | null
          workshop_id: number
        }
        Insert: {
          created_at?: string
          id?: number
          session_id?: string | null
          user_id?: number | null
          workshop_id: number
        }
        Update: {
          created_at?: string
          id?: number
          session_id?: string | null
          user_id?: number | null
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      funding_goals: {
        Row: {
          active: boolean
          created_at: string
          current_amount: number
          description: string | null
          id: string
          sort_order: number
          target_amount: number
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          current_amount?: number
          description?: string | null
          id?: string
          sort_order?: number
          target_amount: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          current_amount?: number
          description?: string | null
          id?: string
          sort_order?: number
          target_amount?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          created_at: string
          email: string | null
          id: number
          message: string | null
          name: string
          phone: string
          service_type: string | null
          status: string
          workshop_id: number
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: number
          message?: string | null
          name: string
          phone: string
          service_type?: string | null
          status?: string
          workshop_id: number
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: number
          message?: string | null
          name?: string
          phone?: string
          service_type?: string | null
          status?: string
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "leads_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_clicks: {
        Row: {
          click_type: string
          created_at: string
          id: number
          listing_id: string
          user_id: string | null
        }
        Insert: {
          click_type: string
          created_at?: string
          id?: number
          listing_id: string
          user_id?: string | null
        }
        Update: {
          click_type?: string
          created_at?: string
          id?: number
          listing_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      listing_messages: {
        Row: {
          buyer_id: number | null
          content: string
          conversation_id: string | null
          created_at: string | null
          id: number
          listing_id: number
          listing_image: string | null
          listing_title: string | null
          obd_report_json: Json | null
          read_at: string | null
          recipient_id: number | null
          replied_at: string | null
          reply: string | null
          sender_auth_id: string | null
          sender_id: number
          vendor_name: string | null
          vendor_wp_id: number | null
        }
        Insert: {
          buyer_id?: number | null
          content: string
          conversation_id?: string | null
          created_at?: string | null
          id?: number
          listing_id: number
          listing_image?: string | null
          listing_title?: string | null
          obd_report_json?: Json | null
          read_at?: string | null
          recipient_id?: number | null
          replied_at?: string | null
          reply?: string | null
          sender_auth_id?: string | null
          sender_id: number
          vendor_name?: string | null
          vendor_wp_id?: number | null
        }
        Update: {
          buyer_id?: number | null
          content?: string
          conversation_id?: string | null
          created_at?: string | null
          id?: number
          listing_id?: number
          listing_image?: string | null
          listing_title?: string | null
          obd_report_json?: Json | null
          read_at?: string | null
          recipient_id?: number | null
          replied_at?: string | null
          reply?: string | null
          sender_auth_id?: string | null
          sender_id?: number
          vendor_name?: string | null
          vendor_wp_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_view_email_state: {
        Row: {
          last_notified_count: number
          listing_id: string
          updated_at: string
        }
        Insert: {
          last_notified_count?: number
          listing_id: string
          updated_at?: string
        }
        Update: {
          last_notified_count?: number
          listing_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      listing_views: {
        Row: {
          last_viewed: string
          listing_id: string
          view_count: number
        }
        Insert: {
          last_viewed?: string
          listing_id: string
          view_count?: number
        }
        Update: {
          last_viewed?: string
          listing_id?: string
          view_count?: number
        }
        Relationships: []
      }
      maintenance_due_sent: {
        Row: {
          id: number
          maintenance_template_id: number
          sent_at: string
          user_vehicle_id: number
          window_days: number
        }
        Insert: {
          id?: number
          maintenance_template_id: number
          sent_at?: string
          user_vehicle_id: number
          window_days: number
        }
        Update: {
          id?: number
          maintenance_template_id?: number
          sent_at?: string
          user_vehicle_id?: number
          window_days?: number
        }
        Relationships: []
      }
      maintenance_templates: {
        Row: {
          created_at: string
          description: string
          id: number
          interval_km: number | null
          interval_months: number | null
          model_id: number | null
          priority: string
          title: string
          type: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: number
          interval_km?: number | null
          interval_months?: number | null
          model_id?: number | null
          priority?: string
          title: string
          type: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: number
          interval_km?: number | null
          interval_months?: number | null
          model_id?: number | null
          priority?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_templates_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: number
          created_at: string
          id: number
          role: string
          user_id: string | null
        }
        Insert: {
          content: string
          conversation_id: number
          created_at?: string
          id?: number
          role: string
          user_id?: string | null
        }
        Update: {
          content?: string
          conversation_id?: number
          created_at?: string
          id?: number
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          channel: string
          created_at: string
          delivered_at: string | null
          error: string | null
          id: number
          notification_id: number
          status: string
          user_id: number
        }
        Insert: {
          channel: string
          created_at?: string
          delivered_at?: string | null
          error?: string | null
          id?: number
          notification_id: number
          status?: string
          user_id: number
        }
        Update: {
          channel?: string
          created_at?: string
          delivered_at?: string | null
          error?: string | null
          id?: number
          notification_id?: number
          status?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          channel: string
          created_at: string
          failed_count: number
          id: number
          metadata: Json | null
          sent_at: string | null
          sent_count: number
          status: string
          target_type: string
          target_value: string | null
          title: string
        }
        Insert: {
          body: string
          channel?: string
          created_at?: string
          failed_count?: number
          id?: number
          metadata?: Json | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          target_type?: string
          target_value?: string | null
          title: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          failed_count?: number
          id?: number
          metadata?: Json | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          target_type?: string
          target_value?: string | null
          title?: string
        }
        Relationships: []
      }
      obd_access: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string
          expires_at: string | null
          granted_by: string | null
          id: string
          last_seen_at: string | null
          note: string | null
          status: string
          updated_at: string
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          last_seen_at?: string | null
          note?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          last_seen_at?: string | null
          note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      obd_access_events: {
        Row: {
          app_version: string | null
          auth_user_id: string | null
          created_at: string
          detail: string | null
          device_model: string | null
          duration_ms: number | null
          email: string | null
          event_type: string
          id: number
          platform: string | null
          route: string | null
        }
        Insert: {
          app_version?: string | null
          auth_user_id?: string | null
          created_at?: string
          detail?: string | null
          device_model?: string | null
          duration_ms?: number | null
          email?: string | null
          event_type: string
          id?: number
          platform?: string | null
          route?: string | null
        }
        Update: {
          app_version?: string | null
          auth_user_id?: string | null
          created_at?: string
          detail?: string | null
          device_model?: string | null
          duration_ms?: number | null
          email?: string | null
          event_type?: string
          id?: number
          platform?: string | null
          route?: string | null
        }
        Relationships: []
      }
      obd_achievements: {
        Row: {
          badge_key: string
          id: number
          meta: Json
          unlocked_at: string
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          badge_key: string
          id?: number
          meta?: Json
          unlocked_at?: string
          user_id: string
          user_vehicle_id: number
        }
        Update: {
          badge_key?: string
          id?: number
          meta?: Json
          unlocked_at?: string
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_achievements_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_affiliate_clicks: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string | null
          id: string
          product_key: string
          source: string
          target_url: string | null
          user_agent: string | null
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          product_key?: string
          source?: string
          target_url?: string | null
          user_agent?: string | null
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          product_key?: string
          source?: string
          target_url?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      obd_ai_reports: {
        Row: {
          content_md: string
          context_json: Json | null
          generated_at: string
          id: number
          report_type: string
          title: string | null
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          content_md: string
          context_json?: Json | null
          generated_at?: string
          id?: number
          report_type: string
          title?: string | null
          user_id?: string
          user_vehicle_id: number
        }
        Update: {
          content_md?: string
          context_json?: Json | null
          generated_at?: string
          id?: number
          report_type?: string
          title?: string | null
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_ai_reports_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_alert_events: {
        Row: {
          acknowledged: boolean
          alert_id: string
          created_at: string
          id: string
          metric: string
          threshold: number
          user_id: string
          value: number
          vehicle_id: number
        }
        Insert: {
          acknowledged?: boolean
          alert_id: string
          created_at?: string
          id?: string
          metric: string
          threshold: number
          user_id: string
          value: number
          vehicle_id: number
        }
        Update: {
          acknowledged?: boolean
          alert_id?: string
          created_at?: string
          id?: string
          metric?: string
          threshold?: number
          user_id?: string
          value?: number
          vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_alert_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "obd_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_alerts: {
        Row: {
          audible: boolean
          cooldown_minutes: number
          created_at: string
          enabled: boolean
          id: string
          label: string
          last_triggered_at: string | null
          metric: string
          notify_push: boolean
          operator: string
          sound_type: string
          threshold: number
          unit: string | null
          updated_at: string
          user_id: string
          vehicle_id: number
        }
        Insert: {
          audible?: boolean
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          id?: string
          label: string
          last_triggered_at?: string | null
          metric: string
          notify_push?: boolean
          operator: string
          sound_type?: string
          threshold: number
          unit?: string | null
          updated_at?: string
          user_id: string
          vehicle_id: number
        }
        Update: {
          audible?: boolean
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          id?: string
          label?: string
          last_triggered_at?: string | null
          metric?: string
          notify_push?: boolean
          operator?: string
          sound_type?: string
          threshold?: number
          unit?: string | null
          updated_at?: string
          user_id?: string
          vehicle_id?: number
        }
        Relationships: []
      }
      obd_custom_pids: {
        Row: {
          active: boolean
          bytes_expected: number
          command: string
          created_at: string
          formula_expr: string
          id: string
          name: string
          range_max: number
          range_min: number
          source_note: string | null
          unit: string
          updated_at: string
          user_id: string
          vehicle_id: number | null
        }
        Insert: {
          active?: boolean
          bytes_expected?: number
          command: string
          created_at?: string
          formula_expr: string
          id?: string
          name: string
          range_max: number
          range_min: number
          source_note?: string | null
          unit?: string
          updated_at?: string
          user_id: string
          vehicle_id?: number | null
        }
        Update: {
          active?: boolean
          bytes_expected?: number
          command?: string
          created_at?: string
          formula_expr?: string
          id?: string
          name?: string
          range_max?: number
          range_min?: number
          source_note?: string | null
          unit?: string
          updated_at?: string
          user_id?: string
          vehicle_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obd_custom_pids_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_dtc_catalog: {
        Row: {
          code: string
          created_at: string
          description_pt: string
          severity: string
        }
        Insert: {
          code: string
          created_at?: string
          description_pt: string
          severity?: string
        }
        Update: {
          code?: string
          created_at?: string
          description_pt?: string
          severity?: string
        }
        Relationships: []
      }
      obd_dtc_laudos: {
        Row: {
          dtc: string
          generated_at: string
          id: number
          laudo_json: Json
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          dtc: string
          generated_at?: string
          id?: number
          laudo_json: Json
          user_id?: string
          user_vehicle_id: number
        }
        Update: {
          dtc?: string
          generated_at?: string
          id?: number
          laudo_json?: Json
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_dtc_laudos_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_hv_feedback: {
        Row: {
          brand: string | null
          cmd: string
          created_at: string
          expected_value: number | null
          id: string
          label: string
          note: string | null
          reported_value: number | null
          tier: string
          unit: string | null
          user_vehicle_id: number
        }
        Insert: {
          brand?: string | null
          cmd: string
          created_at?: string
          expected_value?: number | null
          id?: string
          label: string
          note?: string | null
          reported_value?: number | null
          tier: string
          unit?: string | null
          user_vehicle_id: number
        }
        Update: {
          brand?: string | null
          cmd?: string
          created_at?: string
          expected_value?: number | null
          id?: string
          label?: string
          note?: string | null
          reported_value?: number | null
          tier?: string
          unit?: string | null
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_hv_feedback_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_insight_dismissals: {
        Row: {
          dismissed_at: string
          dismissed_by: string
          id: number
          pid: string
          stat: string
          user_vehicle_id: number
        }
        Insert: {
          dismissed_at?: string
          dismissed_by?: string
          id?: number
          pid: string
          stat: string
          user_vehicle_id: number
        }
        Update: {
          dismissed_at?: string
          dismissed_by?: string
          id?: number
          pid?: string
          stat?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_insight_dismissals_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_insights_daily: {
        Row: {
          date: string
          generated_at: string
          id: number
          insights: Json
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          date: string
          generated_at?: string
          id?: number
          insights?: Json
          user_id: string
          user_vehicle_id: number
        }
        Update: {
          date?: string
          generated_at?: string
          id?: number
          insights?: Json
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_insights_daily_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_interest_leads: {
        Row: {
          created_at: string
          device: string | null
          email: string
          has_dongle: boolean | null
          id: string
          name: string
          notes: string | null
          phone: string
          source: string | null
          user_agent: string | null
          user_id: string | null
          vehicle: string | null
        }
        Insert: {
          created_at?: string
          device?: string | null
          email: string
          has_dongle?: boolean | null
          id?: string
          name: string
          notes?: string | null
          phone: string
          source?: string | null
          user_agent?: string | null
          user_id?: string | null
          vehicle?: string | null
        }
        Update: {
          created_at?: string
          device?: string | null
          email?: string
          has_dongle?: boolean | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          source?: string | null
          user_agent?: string | null
          user_id?: string | null
          vehicle?: string | null
        }
        Relationships: []
      }
      obd_layouts: {
        Row: {
          created_at: string
          id: string
          layout: Json
          updated_at: string
          user_id: string
          vehicle_id: number
        }
        Insert: {
          created_at?: string
          id?: string
          layout?: Json
          updated_at?: string
          user_id: string
          vehicle_id: number
        }
        Update: {
          created_at?: string
          id?: string
          layout?: Json
          updated_at?: string
          user_id?: string
          vehicle_id?: number
        }
        Relationships: []
      }
      obd_live_shares: {
        Row: {
          created_at: string
          expires_at: string
          id: number
          note: string | null
          owner_auth_id: string
          revoked_at: string | null
          token: string
          user_vehicle_id: number
          vehicle_label: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: number
          note?: string | null
          owner_auth_id: string
          revoked_at?: string | null
          token: string
          user_vehicle_id: number
          vehicle_label?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: number
          note?: string | null
          owner_auth_id?: string
          revoked_at?: string | null
          token?: string
          user_vehicle_id?: number
          vehicle_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obd_live_shares_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_passport_events: {
        Row: {
          created_at: string
          event_hash: string
          event_type: string
          id: number
          km: number | null
          occurred_at: string
          payload: Json
          prev_hash: string | null
          title: string
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          created_at?: string
          event_hash: string
          event_type: string
          id?: number
          km?: number | null
          occurred_at?: string
          payload?: Json
          prev_hash?: string | null
          title: string
          user_id: string
          user_vehicle_id: number
        }
        Update: {
          created_at?: string
          event_hash?: string
          event_type?: string
          id?: number
          km?: number | null
          occurred_at?: string
          payload?: Json
          prev_hash?: string | null
          title?: string
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_passport_events_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_pid_aggregates: {
        Row: {
          confidence: string
          did_hex: string
          ecu_header: string
          first_seen_at: string
          id: string
          last_seen_at: string
          response_count: number
          unique_vehicles_count: number
          updated_at: string
          value_max: number | null
          value_mean: number | null
          value_min: number | null
          value_stddev: number | null
          vehicle_brand: string
          vehicle_model: string | null
        }
        Insert: {
          confidence?: string
          did_hex: string
          ecu_header: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          response_count?: number
          unique_vehicles_count?: number
          updated_at?: string
          value_max?: number | null
          value_mean?: number | null
          value_min?: number | null
          value_stddev?: number | null
          vehicle_brand: string
          vehicle_model?: string | null
        }
        Update: {
          confidence?: string
          did_hex?: string
          ecu_header?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          response_count?: number
          unique_vehicles_count?: number
          updated_at?: string
          value_max?: number | null
          value_mean?: number | null
          value_min?: number | null
          value_stddev?: number | null
          vehicle_brand?: string
          vehicle_model?: string | null
        }
        Relationships: []
      }
      obd_pid_discoveries: {
        Row: {
          created_at: string
          did_hex: string
          ecu_header: string
          id: string
          response_length: number
          response_raw: string
          session_hash: string
          submitted_by: string
          value_observed: number | null
          vehicle_brand: string
          vehicle_model: string | null
          vehicle_year: number | null
          vin_prefix: string | null
        }
        Insert: {
          created_at?: string
          did_hex: string
          ecu_header: string
          id?: string
          response_length: number
          response_raw: string
          session_hash: string
          submitted_by: string
          value_observed?: number | null
          vehicle_brand: string
          vehicle_model?: string | null
          vehicle_year?: number | null
          vin_prefix?: string | null
        }
        Update: {
          created_at?: string
          did_hex?: string
          ecu_header?: string
          id?: string
          response_length?: number
          response_raw?: string
          session_hash?: string
          submitted_by?: string
          value_observed?: number | null
          vehicle_brand?: string
          vehicle_model?: string | null
          vehicle_year?: number | null
          vin_prefix?: string | null
        }
        Relationships: []
      }
      obd_pid_label_hypotheses: {
        Row: {
          confidence: string
          correlation_r: number
          did_hex: string
          ecu_header: string
          id: number
          reference_pid: string
          sample_count: number
          stimulus_types: string[]
          suggested_label: string
          updated_at: string
          vehicle_brand: string
          vehicle_model: string
          vehicles_count: number
        }
        Insert: {
          confidence: string
          correlation_r: number
          did_hex: string
          ecu_header: string
          id?: number
          reference_pid: string
          sample_count: number
          stimulus_types?: string[]
          suggested_label: string
          updated_at?: string
          vehicle_brand: string
          vehicle_model?: string
          vehicles_count: number
        }
        Update: {
          confidence?: string
          correlation_r?: number
          did_hex?: string
          ecu_header?: string
          id?: number
          reference_pid?: string
          sample_count?: number
          stimulus_types?: string[]
          suggested_label?: string
          updated_at?: string
          vehicle_brand?: string
          vehicle_model?: string
          vehicles_count?: number
        }
        Relationships: []
      }
      obd_samples: {
        Row: {
          id: number
          pid: string
          session_id: number
          ts: string
          value_num: number | null
          value_text: string | null
        }
        Insert: {
          id?: number
          pid: string
          session_id: number
          ts?: string
          value_num?: number | null
          value_text?: string | null
        }
        Update: {
          id?: number
          pid?: string
          session_id?: number
          ts?: string
          value_num?: number | null
          value_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obd_samples_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "obd_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_sessions: {
        Row: {
          created_at: string
          dtcs: Json
          ended_at: string | null
          id: number
          notes: string | null
          protocol: string | null
          share_expires_at: string | null
          share_token: string | null
          started_at: string
          summary: Json
          updated_at: string
          user_vehicle_id: number
          vin: string | null
        }
        Insert: {
          created_at?: string
          dtcs?: Json
          ended_at?: string | null
          id?: number
          notes?: string | null
          protocol?: string | null
          share_expires_at?: string | null
          share_token?: string | null
          started_at?: string
          summary?: Json
          updated_at?: string
          user_vehicle_id: number
          vin?: string | null
        }
        Update: {
          created_at?: string
          dtcs?: Json
          ended_at?: string | null
          id?: number
          notes?: string | null
          protocol?: string | null
          share_expires_at?: string | null
          share_token?: string | null
          started_at?: string
          summary?: Json
          updated_at?: string
          user_vehicle_id?: number
          vin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obd_sessions_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_stimulus_runs: {
        Row: {
          candidates_used: Json
          created_at: string
          duration_ms: number
          id: string
          ref_pids_used: string[]
          sample_count: number
          session_hash: string
          stimulus_type: string
          submitted_by: string
          vehicle_brand: string
          vehicle_model: string | null
          vehicle_year: number | null
          vin_prefix: string | null
        }
        Insert: {
          candidates_used?: Json
          created_at?: string
          duration_ms: number
          id?: string
          ref_pids_used?: string[]
          sample_count?: number
          session_hash: string
          stimulus_type: string
          submitted_by: string
          vehicle_brand: string
          vehicle_model?: string | null
          vehicle_year?: number | null
          vin_prefix?: string | null
        }
        Update: {
          candidates_used?: Json
          created_at?: string
          duration_ms?: number
          id?: string
          ref_pids_used?: string[]
          sample_count?: number
          session_hash?: string
          stimulus_type?: string
          submitted_by?: string
          vehicle_brand?: string
          vehicle_model?: string | null
          vehicle_year?: number | null
          vin_prefix?: string | null
        }
        Relationships: []
      }
      obd_stimulus_samples: {
        Row: {
          candidate_values: Json
          id: number
          ref_values: Json
          run_id: string
          t_ms: number
        }
        Insert: {
          candidate_values: Json
          id?: number
          ref_values: Json
          run_id: string
          t_ms: number
        }
        Update: {
          candidate_values?: Json
          id?: number
          ref_values?: Json
          run_id?: string
          t_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_stimulus_samples_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "obd_stimulus_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_trips: {
        Row: {
          avg_consumption: number | null
          avg_speed: number | null
          created_at: string
          distance_km: number | null
          duration_s: number | null
          ended_at: string | null
          id: number
          idle_time_s: number | null
          max_speed: number | null
          max_temp: number | null
          route_geojson: Json | null
          started_at: string
          summary: Json | null
          user_id: string
          user_vehicle_id: number
        }
        Insert: {
          avg_consumption?: number | null
          avg_speed?: number | null
          created_at?: string
          distance_km?: number | null
          duration_s?: number | null
          ended_at?: string | null
          id?: number
          idle_time_s?: number | null
          max_speed?: number | null
          max_temp?: number | null
          route_geojson?: Json | null
          started_at?: string
          summary?: Json | null
          user_id?: string
          user_vehicle_id: number
        }
        Update: {
          avg_consumption?: number | null
          avg_speed?: number | null
          created_at?: string
          distance_km?: number | null
          duration_s?: number | null
          ended_at?: string | null
          id?: number
          idle_time_s?: number | null
          max_speed?: number | null
          max_temp?: number | null
          route_geojson?: Json | null
          started_at?: string
          summary?: Json | null
          user_id?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_trips_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_user_hv_settings: {
        Row: {
          created_at: string
          id: string
          opt_in_community: boolean
          opted_in_at: string | null
          updated_at: string
          user_vehicle_id: number
        }
        Insert: {
          created_at?: string
          id?: string
          opt_in_community?: boolean
          opted_in_at?: string | null
          updated_at?: string
          user_vehicle_id: number
        }
        Update: {
          created_at?: string
          id?: string
          opt_in_community?: boolean
          opted_in_at?: string | null
          updated_at?: string
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obd_user_hv_settings_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: true
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      obd_user_preferences: {
        Row: {
          created_at: string
          dashboard_cards: Json
          id: string
          overview_cards: Json
          preferences: Json
          updated_at: string
          user_id: string
          vehicle_id: number
        }
        Insert: {
          created_at?: string
          dashboard_cards?: Json
          id?: string
          overview_cards?: Json
          preferences?: Json
          updated_at?: string
          user_id: string
          vehicle_id: number
        }
        Update: {
          created_at?: string
          dashboard_cards?: Json
          id?: string
          overview_cards?: Json
          preferences?: Json
          updated_at?: string
          user_id?: string
          vehicle_id?: number
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          description: string | null
          entity_ref: string | null
          id: number
          method: string | null
          mp_payment_id: string
          paid_at: string | null
          payer_email: string | null
          payer_name: string | null
          source: string
          status: string
          workshop_id: number | null
        }
        Insert: {
          amount_cents: number
          created_at?: string
          description?: string | null
          entity_ref?: string | null
          id?: number
          method?: string | null
          mp_payment_id: string
          paid_at?: string | null
          payer_email?: string | null
          payer_name?: string | null
          source?: string
          status: string
          workshop_id?: number | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string | null
          entity_ref?: string | null
          id?: number
          method?: string | null
          mp_payment_id?: string
          paid_at?: string | null
          payer_email?: string | null
          payer_name?: string | null
          source?: string
          status?: string
          workshop_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_donations: {
        Row: {
          amount: number
          anonymous: boolean
          contact: string | null
          created_at: string
          display_name: string
          external_ref: string
          goal_id: string | null
          id: string
          message: string | null
          mp_payment_id: string | null
          processed_at: string | null
          status: string
        }
        Insert: {
          amount: number
          anonymous?: boolean
          contact?: string | null
          created_at?: string
          display_name: string
          external_ref: string
          goal_id?: string | null
          id?: string
          message?: string | null
          mp_payment_id?: string | null
          processed_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          anonymous?: boolean
          contact?: string | null
          created_at?: string
          display_name?: string
          external_ref?: string
          goal_id?: string | null
          id?: string
          message?: string | null
          mp_payment_id?: string | null
          processed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_donations_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "funding_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      push_campaign_deliveries: {
        Row: {
          campaign_id: number
          clicked_at: string | null
          created_at: string
          endpoint: string | null
          error: string | null
          id: number
          platform: string | null
          sent_at: string | null
          status: string
          subscription_id: string | null
          user_id: string | null
        }
        Insert: {
          campaign_id: number
          clicked_at?: string | null
          created_at?: string
          endpoint?: string | null
          error?: string | null
          id?: number
          platform?: string | null
          sent_at?: string | null
          status?: string
          subscription_id?: string | null
          user_id?: string | null
        }
        Update: {
          campaign_id?: number
          clicked_at?: string | null
          created_at?: string
          endpoint?: string | null
          error?: string | null
          id?: number
          platform?: string | null
          sent_at?: string | null
          status?: string
          subscription_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_campaign_deliveries_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "push_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_campaign_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_campaigns: {
        Row: {
          audience_count: number | null
          body: string
          click_count: number | null
          created_at: string
          created_by: string | null
          failed_count: number | null
          id: number
          image_url: string | null
          scheduled_at: string | null
          sent_at: string | null
          sent_count: number | null
          status: string
          target_filter: Json
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          audience_count?: number | null
          body: string
          click_count?: number | null
          created_at?: string
          created_by?: string | null
          failed_count?: number | null
          id?: number
          image_url?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number | null
          status?: string
          target_filter?: Json
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          audience_count?: number | null
          body?: string
          click_count?: number | null
          created_at?: string
          created_by?: string | null
          failed_count?: number | null
          id?: number
          image_url?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number | null
          status?: string
          target_filter?: Json
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      push_register_attempts: {
        Row: {
          app_build: string | null
          created_at: string
          email: string | null
          id: string
          permission: string | null
          platform: string | null
          provider: string | null
          reason: string | null
          status: string
          step: string
          token_prefix: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          app_build?: string | null
          created_at?: string
          email?: string | null
          id?: string
          permission?: string | null
          platform?: string | null
          provider?: string | null
          reason?: string | null
          status: string
          step: string
          token_prefix?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_build?: string | null
          created_at?: string
          email?: string | null
          id?: string
          permission?: string | null
          platform?: string | null
          provider?: string | null
          reason?: string | null
          status?: string
          step?: string
          token_prefix?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      push_send_log: {
        Row: {
          created_at: string
          error: string | null
          http_status: number | null
          id: string
          ok: boolean
          platform: string | null
          provider: string | null
          subscription_id: string | null
          title: string | null
          token_prefix: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          error?: string | null
          http_status?: number | null
          id?: string
          ok?: boolean
          platform?: string | null
          provider?: string | null
          subscription_id?: string | null
          title?: string | null
          token_prefix?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          http_status?: number | null
          id?: string
          ok?: boolean
          platform?: string | null
          provider?: string | null
          subscription_id?: string | null
          title?: string | null
          token_prefix?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          app_version: string | null
          auth: string | null
          created_at: string
          device_id: string | null
          device_model: string | null
          endpoint: string
          id: string
          is_active: boolean
          last_used_at: string | null
          logout_at: string | null
          os_version: string | null
          p256dh: string | null
          platform: string
          provider: string
          updated_at: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          auth?: string | null
          created_at?: string
          device_id?: string | null
          device_model?: string | null
          endpoint: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          logout_at?: string | null
          os_version?: string | null
          p256dh?: string | null
          platform: string
          provider: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          auth?: string | null
          created_at?: string
          device_id?: string | null
          device_model?: string | null
          endpoint?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          logout_at?: string | null
          os_version?: string | null
          p256dh?: string | null
          platform?: string
          provider?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      push_templates: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: number
          image_url: string | null
          name: string
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: number
          image_url?: string | null
          name: string
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: number
          image_url?: string | null
          name?: string
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      qr_campaigns: {
        Row: {
          created_at: string
          ends_at: string
          id: number
          location: string | null
          name: string
          notify_admin_conversions: boolean
          notify_admin_each_scan: boolean
          slug: string
          starts_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: number
          location?: string | null
          name: string
          notify_admin_conversions?: boolean
          notify_admin_each_scan?: boolean
          slug: string
          starts_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: number
          location?: string | null
          name?: string
          notify_admin_conversions?: boolean
          notify_admin_each_scan?: boolean
          slug?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      qr_scan_conversions: {
        Row: {
          amount_cents: number | null
          auth_user_id: string | null
          campaign_id: number | null
          created_at: string
          id: number
          kind: string
          metadata: Json | null
          ref_id: string | null
          scan_id: number | null
          session_id: string
        }
        Insert: {
          amount_cents?: number | null
          auth_user_id?: string | null
          campaign_id?: number | null
          created_at?: string
          id?: number
          kind: string
          metadata?: Json | null
          ref_id?: string | null
          scan_id?: number | null
          session_id: string
        }
        Update: {
          amount_cents?: number | null
          auth_user_id?: string | null
          campaign_id?: number | null
          created_at?: string
          id?: number
          kind?: string
          metadata?: Json | null
          ref_id?: string | null
          scan_id?: number | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_scan_conversions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "qr_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_scan_conversions_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "qr_scans"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_scans: {
        Row: {
          auth_user_id: string | null
          browser: string | null
          campaign_id: number | null
          city: string | null
          confidence: string
          country: string | null
          created_at: string
          device_type: string | null
          id: number
          ip: string | null
          is_pwa: boolean | null
          kind: string
          landed_path: string | null
          language: string | null
          latitude: number | null
          longitude: number | null
          os: string | null
          referer: string | null
          region: string | null
          screen: string | null
          session_id: string
          timezone: string | null
          user_agent: string | null
        }
        Insert: {
          auth_user_id?: string | null
          browser?: string | null
          campaign_id?: number | null
          city?: string | null
          confidence?: string
          country?: string | null
          created_at?: string
          device_type?: string | null
          id?: number
          ip?: string | null
          is_pwa?: boolean | null
          kind?: string
          landed_path?: string | null
          language?: string | null
          latitude?: number | null
          longitude?: number | null
          os?: string | null
          referer?: string | null
          region?: string | null
          screen?: string | null
          session_id: string
          timezone?: string | null
          user_agent?: string | null
        }
        Update: {
          auth_user_id?: string | null
          browser?: string | null
          campaign_id?: number | null
          city?: string | null
          confidence?: string
          country?: string | null
          created_at?: string
          device_type?: string | null
          id?: number
          ip?: string | null
          is_pwa?: boolean | null
          kind?: string
          landed_path?: string | null
          language?: string | null
          latitude?: number | null
          longitude?: number | null
          os?: string | null
          referer?: string | null
          region?: string | null
          screen?: string | null
          session_id?: string
          timezone?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qr_scans_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "qr_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_history: {
        Row: {
          actor_role: string | null
          actor_user_id: number | null
          comment: string | null
          created_at: string
          from_status: string | null
          id: number
          quote_id: number
          to_status: string
        }
        Insert: {
          actor_role?: string | null
          actor_user_id?: number | null
          comment?: string | null
          created_at?: string
          from_status?: string | null
          id?: number
          quote_id: number
          to_status: string
        }
        Update: {
          actor_role?: string | null
          actor_user_id?: number | null
          comment?: string | null
          created_at?: string
          from_status?: string | null
          id?: number
          quote_id?: number
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_history_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_history_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_items: {
        Row: {
          brand: string | null
          created_at: string
          description: string
          id: number
          kind: string
          quantity: number
          quote_id: number
          sort_order: number
          total: number
          unit_price: number
        }
        Insert: {
          brand?: string | null
          created_at?: string
          description: string
          id?: number
          kind: string
          quantity?: number
          quote_id: number
          sort_order?: number
          total?: number
          unit_price?: number
        }
        Update: {
          brand?: string | null
          created_at?: string
          description?: string
          id?: number
          kind?: string
          quantity?: number
          quote_id?: number
          sort_order?: number
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: number
          mime_type: string | null
          quote_id: number
          size_bytes: number | null
          storage_path: string
          uploaded_by_role: string
          uploaded_by_user_id: number
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: number
          mime_type?: string | null
          quote_id: number
          size_bytes?: number | null
          storage_path: string
          uploaded_by_role: string
          uploaded_by_user_id: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: number
          mime_type?: string | null
          quote_id?: number
          size_bytes?: number | null
          storage_path?: string
          uploaded_by_role?: string
          uploaded_by_user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_photos_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_photos_uploaded_by_user_id_fkey"
            columns: ["uploaded_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          appointment_id: number | null
          client_manual_report_json: Json | null
          client_request: string | null
          client_snapshot: Json | null
          client_user_id: number
          created_at: string
          discount: number
          estimated_duration: string | null
          id: number
          in_preparation_at: string | null
          obd_snapshot_json: Json | null
          payment_terms: string | null
          received_at: string | null
          rejection_reason: string | null
          responded_at: string | null
          sent_at: string | null
          status: string
          subtotal: number
          total: number
          updated_at: string
          valid_until: string | null
          vehicle_id: number | null
          vehicle_snapshot: Json | null
          viewed_at: string | null
          workshop_id: number
          workshop_notes: string | null
          workshop_snapshot: Json | null
        }
        Insert: {
          appointment_id?: number | null
          client_manual_report_json?: Json | null
          client_request?: string | null
          client_snapshot?: Json | null
          client_user_id: number
          created_at?: string
          discount?: number
          estimated_duration?: string | null
          id?: number
          in_preparation_at?: string | null
          obd_snapshot_json?: Json | null
          payment_terms?: string | null
          received_at?: string | null
          rejection_reason?: string | null
          responded_at?: string | null
          sent_at?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          valid_until?: string | null
          vehicle_id?: number | null
          vehicle_snapshot?: Json | null
          viewed_at?: string | null
          workshop_id: number
          workshop_notes?: string | null
          workshop_snapshot?: Json | null
        }
        Update: {
          appointment_id?: number | null
          client_manual_report_json?: Json | null
          client_request?: string | null
          client_snapshot?: Json | null
          client_user_id?: number
          created_at?: string
          discount?: number
          estimated_duration?: string | null
          id?: number
          in_preparation_at?: string | null
          obd_snapshot_json?: Json | null
          payment_terms?: string | null
          received_at?: string | null
          rejection_reason?: string | null
          responded_at?: string | null
          sent_at?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          valid_until?: string | null
          vehicle_id?: number | null
          vehicle_snapshot?: Json | null
          viewed_at?: string | null
          workshop_id?: number
          workshop_notes?: string | null
          workshop_snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "workshop_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_client_user_id_fkey"
            columns: ["client_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_email: string | null
          author_name: string | null
          comment: string | null
          created_at: string
          id: number
          owner_reply: string | null
          pending: boolean
          rating: number
          workshop_id: number
        }
        Insert: {
          author_email?: string | null
          author_name?: string | null
          comment?: string | null
          created_at?: string
          id?: number
          owner_reply?: string | null
          pending?: boolean
          rating: number
          workshop_id: number
        }
        Update: {
          author_email?: string | null
          author_name?: string | null
          comment?: string | null
          created_at?: string
          id?: number
          owner_reply?: string | null
          pending?: boolean
          rating?: number
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_routes: {
        Row: {
          created_at: string
          dest_label: string
          dest_lat: number
          dest_lng: number
          distance_km: number | null
          duration_min: number | null
          energy_cost: number | null
          energy_kwh: number | null
          id: string
          is_favorite: boolean
          name: string
          origin_label: string
          origin_lat: number
          origin_lng: number
          params: Json
          stops: Json
          toll_cost: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dest_label: string
          dest_lat: number
          dest_lng: number
          distance_km?: number | null
          duration_min?: number | null
          energy_cost?: number | null
          energy_kwh?: number | null
          id?: string
          is_favorite?: boolean
          name: string
          origin_label: string
          origin_lat: number
          origin_lng: number
          params?: Json
          stops?: Json
          toll_cost?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dest_label?: string
          dest_lat?: number
          dest_lng?: number
          distance_km?: number | null
          duration_min?: number | null
          energy_cost?: number | null
          energy_kwh?: number | null
          id?: string
          is_favorite?: boolean
          name?: string
          origin_label?: string
          origin_lat?: number
          origin_lng?: number
          params?: Json
          stops?: Json
          toll_cost?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      seller_email_map: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: number
          wp_user_id: number
          wp_user_name: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id?: number
          wp_user_id: number
          wp_user_name?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: number
          wp_user_id?: number
          wp_user_name?: string | null
        }
        Relationships: []
      }
      service_records: {
        Row: {
          cost: string | null
          created_at: string
          description: string | null
          id: number
          km_at_service: number | null
          maintenance_template_id: number | null
          serviced_at: string
          title: string
          user_vehicle_id: number
          workshop_name: string | null
        }
        Insert: {
          cost?: string | null
          created_at?: string
          description?: string | null
          id?: number
          km_at_service?: number | null
          maintenance_template_id?: number | null
          serviced_at?: string
          title: string
          user_vehicle_id: number
          workshop_name?: string | null
        }
        Update: {
          cost?: string | null
          created_at?: string
          description?: string | null
          id?: number
          km_at_service?: number | null
          maintenance_template_id?: number | null
          serviced_at?: string
          title?: string
          user_vehicle_id?: number
          workshop_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_records_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          description: string | null
          icon: string
          id: number
          name: string
          slug: string
        }
        Insert: {
          description?: string | null
          icon: string
          id?: number
          name: string
          slug: string
        }
        Update: {
          description?: string | null
          icon?: string
          id?: number
          name?: string
          slug?: string
        }
        Relationships: []
      }
      supporters: {
        Row: {
          amount: number | null
          anonymous: boolean
          approved: boolean
          contact: string | null
          created_at: string
          display_name: string
          id: string
          message: string | null
          updated_at: string
        }
        Insert: {
          amount?: number | null
          anonymous?: boolean
          approved?: boolean
          contact?: string | null
          created_at?: string
          display_name: string
          id?: string
          message?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          anonymous?: boolean
          approved?: boolean
          contact?: string | null
          created_at?: string
          display_name?: string
          id?: string
          message?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      sync_state: {
        Row: {
          key: string
          last_cursor: string | null
          last_run_at: string | null
          updated_at: string
        }
        Insert: {
          key: string
          last_cursor?: string | null
          last_run_at?: string | null
          updated_at?: string
        }
        Update: {
          key?: string
          last_cursor?: string | null
          last_run_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      toll_plazas: {
        Row: {
          concessionaire: string | null
          created_at: string
          fare_car: number | null
          fare_reference_date: string | null
          highway: string | null
          id: string
          km: number | null
          lat: number
          lng: number
          name: string
          source: string | null
          state: string | null
          updated_at: string
        }
        Insert: {
          concessionaire?: string | null
          created_at?: string
          fare_car?: number | null
          fare_reference_date?: string | null
          highway?: string | null
          id?: string
          km?: number | null
          lat: number
          lng: number
          name: string
          source?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          concessionaire?: string | null
          created_at?: string
          fare_car?: number | null
          fare_reference_date?: string | null
          highway?: string | null
          id?: string
          km?: number | null
          lat?: number
          lng?: number
          name?: string
          source?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_crm_integrations: {
        Row: {
          created_at: string
          enabled: boolean
          lead_email: string | null
          notes: string | null
          provider_hint: string | null
          updated_at: string
          updated_by_admin: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          lead_email?: string | null
          notes?: string | null
          provider_hint?: string | null
          updated_at?: string
          updated_by_admin?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          lead_email?: string | null
          notes?: string | null
          provider_hint?: string | null
          updated_at?: string
          updated_by_admin?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          comment_id: string | null
          created_at: string
          email_sent_at: string | null
          id: string
          link: string | null
          post_id: string | null
          push_sent_at: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          body?: string | null
          comment_id?: string | null
          created_at?: string
          email_sent_at?: string | null
          id?: string
          link?: string | null
          post_id?: string | null
          push_sent_at?: string | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          comment_id?: string | null
          created_at?: string
          email_sent_at?: string | null
          id?: string
          link?: string | null
          post_id?: string | null
          push_sent_at?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_vehicles: {
        Row: {
          brand_text: string | null
          color: string | null
          created_at: string
          current_km: number
          fipe_brand_code: string | null
          fipe_code: string | null
          fipe_model_code: string | null
          fipe_year_code: string | null
          id: number
          is_default: boolean
          license_plate: string | null
          model_text: string | null
          nickname: string | null
          purchase_year: number | null
          share_token: string | null
          updated_at: string
          user_id: number
          version_id: number | null
        }
        Insert: {
          brand_text?: string | null
          color?: string | null
          created_at?: string
          current_km?: number
          fipe_brand_code?: string | null
          fipe_code?: string | null
          fipe_model_code?: string | null
          fipe_year_code?: string | null
          id?: number
          is_default?: boolean
          license_plate?: string | null
          model_text?: string | null
          nickname?: string | null
          purchase_year?: number | null
          share_token?: string | null
          updated_at?: string
          user_id: number
          version_id?: number | null
        }
        Update: {
          brand_text?: string | null
          color?: string | null
          created_at?: string
          current_km?: number
          fipe_brand_code?: string | null
          fipe_code?: string | null
          fipe_model_code?: string | null
          fipe_year_code?: string | null
          id?: number
          is_default?: boolean
          license_plate?: string | null
          model_text?: string | null
          nickname?: string | null
          purchase_year?: number | null
          share_token?: string | null
          updated_at?: string
          user_id?: number
          version_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_vehicles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_vehicles_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "vehicle_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string
          email_verified: boolean
          id: number
          name: string
          phone: string | null
          updated_at: string
          workshop_id: number | null
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email: string
          email_verified?: boolean
          id?: number
          name: string
          phone?: string | null
          updated_at?: string
          workshop_id?: number | null
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string
          email_verified?: boolean
          id?: number
          name?: string
          phone?: string | null
          updated_at?: string
          workshop_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "users_workshop_id_fk"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      vehica_cache: {
        Row: {
          data: Json
          fetched_at: string
          key: string
        }
        Insert: {
          data: Json
          fetched_at?: string
          key: string
        }
        Update: {
          data?: Json
          fetched_at?: string
          key?: string
        }
        Relationships: []
      }
      vehica_seller_phones: {
        Row: {
          fetched_at: string
          last_error: string | null
          phone: string | null
          wp_user_id: number
        }
        Insert: {
          fetched_at?: string
          last_error?: string | null
          phone?: string | null
          wp_user_id: number
        }
        Update: {
          fetched_at?: string
          last_error?: string | null
          phone?: string | null
          wp_user_id?: number
        }
        Relationships: []
      }
      vehicle_brands: {
        Row: {
          created_at: string
          id: number
          logo_url: string | null
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: number
          logo_url?: string | null
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: number
          logo_url?: string | null
          name?: string
          slug?: string
        }
        Relationships: []
      }
      vehicle_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          expense_date: string
          id: number
          notes: string | null
          user_vehicle_id: number
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          description: string
          expense_date: string
          id?: number
          notes?: string | null
          user_vehicle_id: number
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          expense_date?: string
          id?: number
          notes?: string | null
          user_vehicle_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_expenses_user_vehicle_id_fkey"
            columns: ["user_vehicle_id"]
            isOneToOne: false
            referencedRelation: "user_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_manuals: {
        Row: {
          brand: string
          created_at: string
          id: number
          manual_url: string | null
          model: string
          not_found: boolean
          pdf_url: string | null
          source: string | null
          title: string | null
          updated_at: string
          version: string | null
          year: number | null
        }
        Insert: {
          brand: string
          created_at?: string
          id?: number
          manual_url?: string | null
          model: string
          not_found?: boolean
          pdf_url?: string | null
          source?: string | null
          title?: string | null
          updated_at?: string
          version?: string | null
          year?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          id?: number
          manual_url?: string | null
          model?: string
          not_found?: boolean
          pdf_url?: string | null
          source?: string | null
          title?: string | null
          updated_at?: string
          version?: string | null
          year?: number | null
        }
        Relationships: []
      }
      vehicle_models: {
        Row: {
          brand_id: number
          created_at: string
          id: number
          image_source: string | null
          image_url: string | null
          name: string
          slug: string
          type: string
        }
        Insert: {
          brand_id: number
          created_at?: string
          id?: number
          image_source?: string | null
          image_url?: string | null
          name: string
          slug: string
          type: string
        }
        Update: {
          brand_id?: number
          created_at?: string
          id?: number
          image_source?: string | null
          image_url?: string | null
          name?: string
          slug?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_models_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_recalls: {
        Row: {
          affected_units: number | null
          created_at: string
          description: string
          id: number
          manufacturer: string
          model: string
          reason: string | null
          recall_number: string
          remedy: string | null
          source_url: string | null
          start_date: string | null
          status: string
          updated_at: string
          year_end: number | null
          year_start: number | null
        }
        Insert: {
          affected_units?: number | null
          created_at?: string
          description: string
          id?: number
          manufacturer: string
          model: string
          reason?: string | null
          recall_number: string
          remedy?: string | null
          source_url?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
          year_end?: number | null
          year_start?: number | null
        }
        Update: {
          affected_units?: number | null
          created_at?: string
          description?: string
          id?: number
          manufacturer?: string
          model?: string
          reason?: string | null
          recall_number?: string
          remedy?: string | null
          source_url?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
          year_end?: number | null
          year_start?: number | null
        }
        Relationships: []
      }
      vehicle_reports: {
        Row: {
          consultar_placa_tipo: string
          created_at: string
          email: string
          email_sent_at: string | null
          error_message: string | null
          id: number
          mp_payment_id: string | null
          mp_preference_id: string | null
          paid_at: string | null
          plan_type: string
          plate: string
          protocolo: string | null
          report_html: string | null
          result_json: Json | null
          status: string
          updated_at: string
          user_id: number | null
        }
        Insert: {
          consultar_placa_tipo: string
          created_at?: string
          email: string
          email_sent_at?: string | null
          error_message?: string | null
          id?: number
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          paid_at?: string | null
          plan_type: string
          plate: string
          protocolo?: string | null
          report_html?: string | null
          result_json?: Json | null
          status?: string
          updated_at?: string
          user_id?: number | null
        }
        Update: {
          consultar_placa_tipo?: string
          created_at?: string
          email?: string
          email_sent_at?: string | null
          error_message?: string | null
          id?: number
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          paid_at?: string | null
          plan_type?: string
          plate?: string
          protocolo?: string | null
          report_html?: string | null
          result_json?: Json | null
          status?: string
          updated_at?: string
          user_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_versions: {
        Row: {
          ac_charging_kw: number | null
          battery_kwh: number | null
          charging_connector: string | null
          charging_time_h: number | null
          created_at: string
          dc_charging_kw: number | null
          id: number
          model_id: number
          motor_hp: number | null
          motor_kw: number | null
          name: string
          range_km: number | null
          top_speed_kmh: number | null
          torque_nm: number | null
          warranty_battery_km: number | null
          warranty_battery_years: number | null
          weight_kg: number | null
          year: number
          zero_to_100: number | null
        }
        Insert: {
          ac_charging_kw?: number | null
          battery_kwh?: number | null
          charging_connector?: string | null
          charging_time_h?: number | null
          created_at?: string
          dc_charging_kw?: number | null
          id?: number
          model_id: number
          motor_hp?: number | null
          motor_kw?: number | null
          name: string
          range_km?: number | null
          top_speed_kmh?: number | null
          torque_nm?: number | null
          warranty_battery_km?: number | null
          warranty_battery_years?: number | null
          weight_kg?: number | null
          year: number
          zero_to_100?: number | null
        }
        Update: {
          ac_charging_kw?: number | null
          battery_kwh?: number | null
          charging_connector?: string | null
          charging_time_h?: number | null
          created_at?: string
          dc_charging_kw?: number | null
          id?: number
          model_id?: number
          motor_hp?: number | null
          motor_kw?: number | null
          name?: string
          range_km?: number | null
          top_speed_kmh?: number | null
          torque_nm?: number | null
          warranty_battery_km?: number | null
          warranty_battery_years?: number | null
          weight_kg?: number | null
          year?: number
          zero_to_100?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_versions_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      vin_lookups: {
        Row: {
          city: string | null
          color: string | null
          country: string | null
          created_at: string
          displacement_cc: number | null
          engine_number: string | null
          fuel: string | null
          make: string | null
          model: string | null
          plate: string | null
          power_hp: number | null
          raw: Json | null
          segment: string | null
          source: string
          uf: string | null
          updated_at: string
          version: string | null
          vin: string
          year_fab: number | null
          year_model: number | null
        }
        Insert: {
          city?: string | null
          color?: string | null
          country?: string | null
          created_at?: string
          displacement_cc?: number | null
          engine_number?: string | null
          fuel?: string | null
          make?: string | null
          model?: string | null
          plate?: string | null
          power_hp?: number | null
          raw?: Json | null
          segment?: string | null
          source: string
          uf?: string | null
          updated_at?: string
          version?: string | null
          vin: string
          year_fab?: number | null
          year_model?: number | null
        }
        Update: {
          city?: string | null
          color?: string | null
          country?: string | null
          created_at?: string
          displacement_cc?: number | null
          engine_number?: string | null
          fuel?: string | null
          make?: string | null
          model?: string | null
          plate?: string | null
          power_hp?: number | null
          raw?: Json | null
          segment?: string | null
          source?: string
          uf?: string | null
          updated_at?: string
          version?: string | null
          vin?: string
          year_fab?: number | null
          year_model?: number | null
        }
        Relationships: []
      }
      workshop_appointments: {
        Row: {
          client_name: string
          client_phone: string
          created_at: string
          id: number
          notes: string | null
          quote_id: number | null
          scheduled_at: string | null
          service_type: string | null
          status: string
          updated_at: string
          vehicle_info: string | null
          workshop_id: number
        }
        Insert: {
          client_name: string
          client_phone: string
          created_at?: string
          id?: number
          notes?: string | null
          quote_id?: number | null
          scheduled_at?: string | null
          service_type?: string | null
          status?: string
          updated_at?: string
          vehicle_info?: string | null
          workshop_id: number
        }
        Update: {
          client_name?: string
          client_phone?: string
          created_at?: string
          id?: number
          notes?: string | null
          quote_id?: number | null
          scheduled_at?: string | null
          service_type?: string | null
          status?: string
          updated_at?: string
          vehicle_info?: string | null
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "workshop_appointments_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_images: {
        Row: {
          caption: string | null
          created_at: string
          id: number
          url: string
          workshop_id: number
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: number
          url: string
          workshop_id: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: number
          url?: string
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "workshop_images_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_service_records: {
        Row: {
          client_name: string
          created_at: string
          id: number
          notes: string | null
          performed_at: string
          service_type: string | null
          value: number
          vehicle_info: string | null
          workshop_id: number
        }
        Insert: {
          client_name: string
          created_at?: string
          id?: number
          notes?: string | null
          performed_at?: string
          service_type?: string | null
          value: number
          vehicle_info?: string | null
          workshop_id: number
        }
        Update: {
          client_name?: string
          created_at?: string
          id?: number
          notes?: string | null
          performed_at?: string
          service_type?: string | null
          value?: number
          vehicle_info?: string | null
          workshop_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "workshop_service_records_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      workshops: {
        Row: {
          address: string
          admin_approved: boolean
          admin_approved_at: string | null
          admin_rejection_reason: string | null
          avg_rating: number
          banner_url: string | null
          brands: string[]
          city: string
          created_at: string
          description: string | null
          id: number
          instagram: string | null
          is_admin_created: boolean
          lat: number
          lng: number
          logo_url: string | null
          mp_payment_id: string | null
          name: string
          neighborhood: string | null
          opening_hours: string | null
          owner_user_id: number | null
          pending_review: boolean
          phone: string | null
          plan: string
          provider_type: string
          review_count: number
          service_types: string[]
          slug: string
          state: string
          subscription_expires_at: string | null
          subscription_status: string
          updated_at: string
          verified: boolean
          view_count: number
          website: string | null
          whatsapp: string | null
          whatsapp_click_count: number
          zip_code: string | null
        }
        Insert: {
          address: string
          admin_approved?: boolean
          admin_approved_at?: string | null
          admin_rejection_reason?: string | null
          avg_rating?: number
          banner_url?: string | null
          brands?: string[]
          city: string
          created_at?: string
          description?: string | null
          id?: number
          instagram?: string | null
          is_admin_created?: boolean
          lat: number
          lng: number
          logo_url?: string | null
          mp_payment_id?: string | null
          name: string
          neighborhood?: string | null
          opening_hours?: string | null
          owner_user_id?: number | null
          pending_review?: boolean
          phone?: string | null
          plan?: string
          provider_type?: string
          review_count?: number
          service_types?: string[]
          slug: string
          state: string
          subscription_expires_at?: string | null
          subscription_status?: string
          updated_at?: string
          verified?: boolean
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_click_count?: number
          zip_code?: string | null
        }
        Update: {
          address?: string
          admin_approved?: boolean
          admin_approved_at?: string | null
          admin_rejection_reason?: string | null
          avg_rating?: number
          banner_url?: string | null
          brands?: string[]
          city?: string
          created_at?: string
          description?: string | null
          id?: number
          instagram?: string | null
          is_admin_created?: boolean
          lat?: number
          lng?: number
          logo_url?: string | null
          mp_payment_id?: string | null
          name?: string
          neighborhood?: string | null
          opening_hours?: string | null
          owner_user_id?: number | null
          pending_review?: boolean
          phone?: string | null
          plan?: string
          provider_type?: string
          review_count?: number
          service_types?: string[]
          slug?: string
          state?: string
          subscription_expires_at?: string | null
          subscription_status?: string
          updated_at?: string
          verified?: boolean
          view_count?: number
          website?: string | null
          whatsapp?: string | null
          whatsapp_click_count?: number
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workshops_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bump_listing_view: { Args: { _listing_id: string }; Returns: number }
      current_app_user_id: { Args: never; Returns: number }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_donation_status: {
        Args: { _ref: string }
        Returns: {
          amount: number
          anonymous: boolean
          display_name: string
          mp_payment_id: string
          status: string
        }[]
      }
      get_obd_live_share_meta: {
        Args: { _token: string }
        Returns: {
          active: boolean
          created_at: string
          expires_at: string
          note: string
          vehicle_label: string
        }[]
      }
      get_public_user_profiles: {
        Args: { _auth_ids: string[] }
        Returns: {
          auth_user_id: string
          name: string
        }[]
      }
      get_shared_obd_samples: {
        Args: { _limit?: number; _pid: string; _token: string }
        Returns: {
          ts: string
          value_num: number
        }[]
      }
      get_shared_obd_session: {
        Args: { _token: string }
        Returns: {
          dtcs: Json
          ended_at: string
          id: number
          protocol: string
          share_expires_at: string
          started_at: string
          summary: Json
          vin: string
        }[]
      }
      get_shared_passport_events: {
        Args: { _token: string }
        Returns: {
          created_at: string
          event_hash: string
          event_type: string
          id: number
          km: number | null
          occurred_at: string
          payload: Json
          prev_hash: string | null
          title: string
          user_id: string
          user_vehicle_id: number
        }[]
        SetofOptions: {
          from: "*"
          to: "obd_passport_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_shared_vehicle: {
        Args: { _token: string }
        Returns: {
          brand_text: string
          color: string
          created_at: string
          current_km: number
          id: number
          is_default: boolean
          model_text: string
          nickname: string
          purchase_year: number
          share_token: string
          updated_at: string
          user_id: number
          version_id: number
        }[]
      }
      get_workshop_mp_payment_id: {
        Args: { _workshop_id: number }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_listing_conversation_participant: {
        Args: { _conversation_id: string }
        Returns: boolean
      }
      is_listing_vendor: {
        Args: { _listing_id?: number; _vendor_wp_id: number }
        Returns: boolean
      }
      lm_sender_is_vendor: {
        Args: { _listing_id: number; _sender_id: number; _vendor_wp_id: number }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      push_resolve_audience: {
        Args: { _filter: Json }
        Returns: {
          auth_user_id: string
        }[]
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      refresh_obd_pid_aggregates: { Args: never; Returns: undefined }
      refresh_obd_pid_label_hypotheses: { Args: never; Returns: undefined }
      set_email_queue_service_role_key: {
        Args: { _key: string }
        Returns: undefined
      }
      verify_internal_hook_secret: {
        Args: { _secret: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "owner" | "user"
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
      app_role: ["admin", "owner", "user"],
    },
  },
} as const
