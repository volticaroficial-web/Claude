
-- ============== ENUM de papéis ==============
CREATE TYPE public.app_role AS ENUM ('admin', 'owner', 'user');

-- ============== USERS (perfil) ==============
CREATE TABLE public.users (
  id SERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  workshop_id INTEGER,
  email_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT SELECT ON public.users TO anon;
GRANT ALL ON public.users TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.users_id_seq TO authenticated, service_role;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- ============== USER ROLES ==============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS INTEGER LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.users WHERE auth_user_id = auth.uid() LIMIT 1
$$;

CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Public read users basic" ON public.users FOR SELECT USING (true);
CREATE POLICY "Users update self" ON public.users FOR UPDATE TO authenticated USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());
CREATE POLICY "Users insert self" ON public.users FOR INSERT TO authenticated WITH CHECK (auth_user_id = auth.uid());
CREATE POLICY "Admins manage users" ON public.users FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== WORKSHOPS ==============
CREATE TABLE public.workshops (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  neighborhood TEXT,
  address TEXT NOT NULL,
  zip_code TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  phone TEXT,
  whatsapp TEXT,
  instagram TEXT,
  website TEXT,
  logo_url TEXT,
  banner_url TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  plan TEXT NOT NULL DEFAULT 'free',
  avg_rating REAL NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  service_types TEXT[] NOT NULL DEFAULT '{}',
  brands TEXT[] NOT NULL DEFAULT '{}',
  opening_hours TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  whatsapp_click_count INTEGER NOT NULL DEFAULT 0,
  pending_review BOOLEAN NOT NULL DEFAULT false,
  subscription_status TEXT NOT NULL DEFAULT 'inactive',
  subscription_expires_at TIMESTAMPTZ,
  mp_payment_id TEXT,
  is_admin_created BOOLEAN NOT NULL DEFAULT false,
  provider_type TEXT NOT NULL DEFAULT 'oficina',
  owner_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workshops_is_admin_created_idx ON public.workshops (is_admin_created);
GRANT SELECT ON public.workshops TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workshops TO authenticated;
GRANT ALL ON public.workshops TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.workshops_id_seq TO authenticated, service_role;
ALTER TABLE public.workshops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read workshops" ON public.workshops FOR SELECT USING (true);
CREATE POLICY "Auth insert workshops" ON public.workshops FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Owner update workshop" ON public.workshops FOR UPDATE TO authenticated USING (owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin')) WITH CHECK (owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin delete workshop" ON public.workshops FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.users ADD CONSTRAINT users_workshop_id_fk FOREIGN KEY (workshop_id) REFERENCES public.workshops(id) ON DELETE SET NULL;

-- ============== WORKSHOP IMAGES ==============
CREATE TABLE public.workshop_images (
  id SERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  caption TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.workshop_images TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workshop_images TO authenticated;
GRANT ALL ON public.workshop_images TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.workshop_images_id_seq TO authenticated, service_role;
ALTER TABLE public.workshop_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read wimages" ON public.workshop_images FOR SELECT USING (true);
CREATE POLICY "Owner manage wimages" ON public.workshop_images FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))));

-- ============== REVIEWS ==============
CREATE TABLE public.reviews (
  id SERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  author_name TEXT,
  author_email TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  owner_reply TEXT,
  pending BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.reviews_id_seq TO authenticated, anon, service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Anyone insert review" ON public.reviews FOR INSERT WITH CHECK (true);
CREATE POLICY "Owner reply review" ON public.reviews FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Admin delete review" ON public.reviews FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ============== FAVORITES ==============
CREATE TABLE public.favorites (
  id SERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  session_id TEXT,
  user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO anon, authenticated;
GRANT ALL ON public.favorites TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.favorites_id_seq TO anon, authenticated, service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public manage favorites" ON public.favorites FOR ALL USING (true) WITH CHECK (true);

-- ============== LEADS ==============
CREATE TABLE public.leads (
  id SERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  message TEXT,
  service_type TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT INSERT ON public.leads TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT ALL ON public.leads TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.leads_id_seq TO anon, authenticated, service_role;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone create lead" ON public.leads FOR INSERT WITH CHECK (true);
CREATE POLICY "Owner read leads" ON public.leads FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Owner update leads" ON public.leads FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))));

-- ============== SERVICES ==============
CREATE TABLE public.services (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  description TEXT
);
GRANT SELECT ON public.services TO anon, authenticated;
GRANT ALL ON public.services TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.services_id_seq TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Admin manage services" ON public.services FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== PAYMENTS ==============
CREATE TABLE public.payments (
  id SERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id),
  mp_payment_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  method TEXT,
  payer_name TEXT,
  payer_email TEXT,
  description TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payments_status_idx ON public.payments(status);
CREATE INDEX payments_created_at_idx ON public.payments(created_at);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.payments_id_seq TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner read payments" ON public.payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_id AND (w.owner_user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Admin manage payments" ON public.payments FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== CHARGING STATIONS ==============
CREATE TABLE public.charging_stations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  power_kw REAL NOT NULL,
  connector_type TEXT NOT NULL,
  price_type TEXT NOT NULL DEFAULT 'free',
  price_per_kwh REAL,
  price_per_hour REAL,
  status TEXT NOT NULL DEFAULT 'available',
  hours TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_public BOOLEAN NOT NULL DEFAULT true,
  submitted_by TEXT,
  submitted_by_type TEXT NOT NULL DEFAULT 'user',
  workshop_id INTEGER REFERENCES public.workshops(id) ON DELETE SET NULL,
  phone TEXT,
  whatsapp TEXT,
  local_type TEXT,
  network TEXT,
  ocm_id TEXT,
  rating_avg REAL,
  rating_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.charging_stations TO anon, authenticated;
GRANT INSERT, UPDATE ON public.charging_stations TO authenticated;
GRANT ALL ON public.charging_stations TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.charging_stations_id_seq TO authenticated, service_role;
ALTER TABLE public.charging_stations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read stations" ON public.charging_stations FOR SELECT USING (true);
CREATE POLICY "Auth insert stations" ON public.charging_stations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Admin manage stations" ON public.charging_stations FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== CHARGING STATION REVIEWS ==============
CREATE TABLE public.charging_station_reviews (
  id SERIAL PRIMARY KEY,
  station_id INTEGER NOT NULL REFERENCES public.charging_stations(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  has_defect BOOLEAN NOT NULL DEFAULT false,
  defect_type TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_cs_reviews_session_station ON public.charging_station_reviews(station_id, session_id);
CREATE INDEX idx_cs_reviews_station ON public.charging_station_reviews(station_id);
CREATE INDEX idx_cs_reviews_status ON public.charging_station_reviews(status);
GRANT SELECT, INSERT ON public.charging_station_reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON public.charging_station_reviews TO authenticated;
GRANT ALL ON public.charging_station_reviews TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.charging_station_reviews_id_seq TO anon, authenticated, service_role;
ALTER TABLE public.charging_station_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read cs reviews" ON public.charging_station_reviews FOR SELECT USING (true);
CREATE POLICY "Anyone insert cs review" ON public.charging_station_reviews FOR INSERT WITH CHECK (true);
CREATE POLICY "Admin manage cs reviews" ON public.charging_station_reviews FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== CHAT THREADS / MESSAGES ==============
CREATE TABLE public.chat_threads (
  id SERIAL PRIMARY KEY,
  user1_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  user2_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  listing_id INTEGER,
  listing_title TEXT,
  listing_image TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_chat_threads_user1 ON public.chat_threads(user1_id);
CREATE INDEX idx_chat_threads_user2 ON public.chat_threads(user2_id);
GRANT SELECT, INSERT, UPDATE ON public.chat_threads TO authenticated;
GRANT ALL ON public.chat_threads TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.chat_threads_id_seq TO authenticated, service_role;
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view threads" ON public.chat_threads FOR SELECT TO authenticated
  USING (user1_id = public.current_app_user_id() OR user2_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Participants insert thread" ON public.chat_threads FOR INSERT TO authenticated
  WITH CHECK (user1_id = public.current_app_user_id() OR user2_id = public.current_app_user_id());
CREATE POLICY "Participants update thread" ON public.chat_threads FOR UPDATE TO authenticated
  USING (user1_id = public.current_app_user_id() OR user2_id = public.current_app_user_id());

CREATE TABLE public.chat_messages (
  id SERIAL PRIMARY KEY,
  thread_id INTEGER NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_chat_messages_thread ON public.chat_messages(thread_id);
CREATE INDEX idx_chat_messages_sender ON public.chat_messages(sender_id);
GRANT SELECT, INSERT, UPDATE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.chat_messages_id_seq TO authenticated, service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view messages" ON public.chat_messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chat_threads t WHERE t.id = thread_id AND (t.user1_id = public.current_app_user_id() OR t.user2_id = public.current_app_user_id())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Sender insert message" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = public.current_app_user_id());
CREATE POLICY "Participants update messages" ON public.chat_messages FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chat_threads t WHERE t.id = thread_id AND (t.user1_id = public.current_app_user_id() OR t.user2_id = public.current_app_user_id())));

-- ============== LISTING MESSAGES / VIEWS ==============
CREATE TABLE public.listing_messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL,
  listing_title TEXT,
  listing_image TEXT,
  sender_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vendor_wp_id INTEGER,
  vendor_name TEXT,
  content TEXT NOT NULL,
  reply TEXT,
  replied_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_listing_messages_listing_id ON public.listing_messages(listing_id);
CREATE INDEX idx_listing_messages_sender_id ON public.listing_messages(sender_id);
CREATE INDEX idx_listing_messages_vendor_wp_id ON public.listing_messages(vendor_wp_id);
GRANT SELECT, INSERT, UPDATE ON public.listing_messages TO authenticated;
GRANT ALL ON public.listing_messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.listing_messages_id_seq TO authenticated, service_role;
ALTER TABLE public.listing_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sender view listing msgs" ON public.listing_messages FOR SELECT TO authenticated
  USING (sender_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Sender insert listing msg" ON public.listing_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = public.current_app_user_id());
CREATE POLICY "Admin update listing msgs" ON public.listing_messages FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.listing_views (
  listing_id TEXT PRIMARY KEY,
  view_count INTEGER NOT NULL DEFAULT 0,
  last_viewed TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.listing_views TO anon, authenticated;
GRANT ALL ON public.listing_views TO service_role;
ALTER TABLE public.listing_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public manage views" ON public.listing_views FOR ALL USING (true) WITH CHECK (true);

-- ============== CLASSIFIED CACHE / SELLER MAP ==============
CREATE TABLE public.classified_cache (
  wp_id INTEGER PRIMARY KEY,
  data JSONB NOT NULL,
  cached_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.classified_cache TO anon, authenticated;
GRANT ALL ON public.classified_cache TO service_role;
ALTER TABLE public.classified_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read classified cache" ON public.classified_cache FOR SELECT USING (true);
CREATE POLICY "Admin write classified cache" ON public.classified_cache FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.seller_email_map (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  wp_user_id INTEGER NOT NULL,
  wp_user_name TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.seller_email_map TO authenticated;
GRANT ALL ON public.seller_email_map TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.seller_email_map_id_seq TO service_role;
ALTER TABLE public.seller_email_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin manage seller map" ON public.seller_email_map FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== AI CONVERSATIONS / MESSAGES ==============
CREATE TABLE public.conversations (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.conversations_id_seq TO authenticated, service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth manage conversations" ON public.conversations FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.messages_id_seq TO authenticated, service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth manage messages" ON public.messages FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============== NOTIFICATIONS ==============
CREATE TABLE public.notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email',
  target_type TEXT NOT NULL DEFAULT 'all',
  target_value TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  sent_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.notifications_id_seq TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin manage notifications" ON public.notifications FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.notification_logs (
  id SERIAL PRIMARY KEY,
  notification_id INTEGER NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notification_logs TO authenticated;
GRANT ALL ON public.notification_logs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.notification_logs_id_seq TO service_role;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User read own notif logs" ON public.notification_logs FOR SELECT TO authenticated
  USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin manage notif logs" ON public.notification_logs FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== VEHICLE CATALOG ==============
CREATE TABLE public.vehicle_brands (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vehicle_brands TO anon, authenticated;
GRANT ALL ON public.vehicle_brands TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_brands_id_seq TO service_role;
ALTER TABLE public.vehicle_brands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read brands" ON public.vehicle_brands FOR SELECT USING (true);
CREATE POLICY "Admin manage brands" ON public.vehicle_brands FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.vehicle_models (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL REFERENCES public.vehicle_brands(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vehicle_models TO anon, authenticated;
GRANT ALL ON public.vehicle_models TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_models_id_seq TO service_role;
ALTER TABLE public.vehicle_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read models" ON public.vehicle_models FOR SELECT USING (true);
CREATE POLICY "Admin manage models" ON public.vehicle_models FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.vehicle_versions (
  id SERIAL PRIMARY KEY,
  model_id INTEGER NOT NULL REFERENCES public.vehicle_models(id),
  year INTEGER NOT NULL,
  name TEXT NOT NULL,
  battery_kwh REAL,
  range_km INTEGER,
  motor_kw INTEGER,
  motor_hp INTEGER,
  torque_nm INTEGER,
  ac_charging_kw REAL,
  dc_charging_kw REAL,
  charging_connector TEXT,
  charging_time_h REAL,
  zero_to_100 REAL,
  top_speed_kmh INTEGER,
  weight_kg INTEGER,
  warranty_battery_years INTEGER,
  warranty_battery_km INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vehicle_versions TO anon, authenticated;
GRANT ALL ON public.vehicle_versions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_versions_id_seq TO service_role;
ALTER TABLE public.vehicle_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read versions" ON public.vehicle_versions FOR SELECT USING (true);
CREATE POLICY "Admin manage versions" ON public.vehicle_versions FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.vehicle_recalls (
  id SERIAL PRIMARY KEY,
  recall_number TEXT NOT NULL UNIQUE,
  manufacturer TEXT NOT NULL,
  model TEXT NOT NULL,
  year_start INTEGER,
  year_end INTEGER,
  description TEXT NOT NULL,
  reason TEXT,
  remedy TEXT,
  affected_units INTEGER,
  start_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'em_andamento',
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vehicle_recalls TO anon, authenticated;
GRANT ALL ON public.vehicle_recalls TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_recalls_id_seq TO service_role;
ALTER TABLE public.vehicle_recalls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read recalls" ON public.vehicle_recalls FOR SELECT USING (true);
CREATE POLICY "Admin manage recalls" ON public.vehicle_recalls FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== MAINTENANCE TEMPLATES ==============
CREATE TABLE public.maintenance_templates (
  id SERIAL PRIMARY KEY,
  model_id INTEGER REFERENCES public.vehicle_models(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  interval_km INTEGER,
  interval_months INTEGER,
  priority TEXT NOT NULL DEFAULT 'normal',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.maintenance_templates TO anon, authenticated;
GRANT ALL ON public.maintenance_templates TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.maintenance_templates_id_seq TO service_role;
ALTER TABLE public.maintenance_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read mtemplates" ON public.maintenance_templates FOR SELECT USING (true);
CREATE POLICY "Admin manage mtemplates" ON public.maintenance_templates FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== USER VEHICLES ==============
CREATE TABLE public.user_vehicles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  version_id INTEGER REFERENCES public.vehicle_versions(id),
  nickname TEXT,
  color TEXT,
  license_plate TEXT,
  current_km INTEGER NOT NULL DEFAULT 0,
  purchase_year INTEGER,
  is_default BOOLEAN NOT NULL DEFAULT false,
  brand_text TEXT,
  model_text TEXT,
  share_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_vehicles TO authenticated;
GRANT SELECT ON public.user_vehicles TO anon;
GRANT ALL ON public.user_vehicles TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.user_vehicles_id_seq TO authenticated, service_role;
ALTER TABLE public.user_vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner read vehicles" ON public.user_vehicles FOR SELECT
  USING (user_id = public.current_app_user_id() OR share_token IS NOT NULL OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owner insert vehicle" ON public.user_vehicles FOR INSERT TO authenticated
  WITH CHECK (user_id = public.current_app_user_id());
CREATE POLICY "Owner update vehicle" ON public.user_vehicles FOR UPDATE TO authenticated
  USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owner delete vehicle" ON public.user_vehicles FOR DELETE TO authenticated
  USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));

-- ============== SERVICE RECORDS ==============
CREATE TABLE public.service_records (
  id SERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  maintenance_template_id INTEGER,
  title TEXT NOT NULL,
  description TEXT,
  km_at_service INTEGER,
  serviced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  workshop_name TEXT,
  cost TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_records TO authenticated;
GRANT ALL ON public.service_records TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.service_records_id_seq TO authenticated, service_role;
ALTER TABLE public.service_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manage service records" ON public.service_records FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_vehicles v WHERE v.id = user_vehicle_id AND (v.user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_vehicles v WHERE v.id = user_vehicle_id AND v.user_id = public.current_app_user_id()));

-- ============== VEHICLE EXPENSES ==============
CREATE TABLE public.vehicle_expenses (
  id SERIAL PRIMARY KEY,
  user_vehicle_id INTEGER NOT NULL REFERENCES public.user_vehicles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicle_expenses TO authenticated;
GRANT ALL ON public.vehicle_expenses TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_expenses_id_seq TO authenticated, service_role;
ALTER TABLE public.vehicle_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manage vehicle expenses" ON public.vehicle_expenses FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_vehicles v WHERE v.id = user_vehicle_id AND (v.user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_vehicles v WHERE v.id = user_vehicle_id AND v.user_id = public.current_app_user_id()));

-- ============== ACCELERATION TESTS ==============
CREATE TABLE public.acceleration_tests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  vehicle_id INTEGER REFERENCES public.user_vehicles(id) ON DELETE SET NULL,
  vehicle_display TEXT NOT NULL,
  time_seconds NUMERIC(6,3) NOT NULL,
  gps_accuracy NUMERIC(6,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX acceleration_tests_time_idx ON public.acceleration_tests(time_seconds);
CREATE INDEX acceleration_tests_user_idx ON public.acceleration_tests(user_id);
GRANT SELECT ON public.acceleration_tests TO anon, authenticated;
GRANT INSERT ON public.acceleration_tests TO authenticated;
GRANT UPDATE, DELETE ON public.acceleration_tests TO authenticated;
GRANT ALL ON public.acceleration_tests TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.acceleration_tests_id_seq TO authenticated, service_role;
ALTER TABLE public.acceleration_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read accel" ON public.acceleration_tests FOR SELECT USING (true);
CREATE POLICY "Auth insert accel" ON public.acceleration_tests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Owner update accel" ON public.acceleration_tests FOR UPDATE TO authenticated USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owner delete accel" ON public.acceleration_tests FOR DELETE TO authenticated USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));

-- ============== VEHICLE REPORTS ==============
CREATE TABLE public.vehicle_reports (
  id SERIAL PRIMARY KEY,
  plate TEXT NOT NULL,
  email TEXT NOT NULL,
  plan_type TEXT NOT NULL,
  consultar_placa_tipo TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment',
  mp_preference_id TEXT,
  mp_payment_id TEXT,
  protocolo TEXT,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT INSERT ON public.vehicle_reports TO anon, authenticated;
GRANT SELECT, UPDATE ON public.vehicle_reports TO authenticated;
GRANT ALL ON public.vehicle_reports TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.vehicle_reports_id_seq TO anon, authenticated, service_role;
ALTER TABLE public.vehicle_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone create report" ON public.vehicle_reports FOR INSERT WITH CHECK (true);
CREATE POLICY "Owner read report" ON public.vehicle_reports FOR SELECT TO authenticated
  USING (user_id = public.current_app_user_id() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin manage reports" ON public.vehicle_reports FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============== TRIGGERS updated_at ==============
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_users_updated BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_workshops_updated BEFORE UPDATE ON public.workshops FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_charging_stations_updated BEFORE UPDATE ON public.charging_stations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_user_vehicles_updated BEFORE UPDATE ON public.user_vehicles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_vehicle_recalls_updated BEFORE UPDATE ON public.vehicle_recalls FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_vehicle_reports_updated BEFORE UPDATE ON public.vehicle_reports FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============== AUTO-CREATE USER PROFILE ON SIGNUP ==============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.users (auth_user_id, name, email, email_verified)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.email_confirmed_at IS NOT NULL
  )
  ON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
