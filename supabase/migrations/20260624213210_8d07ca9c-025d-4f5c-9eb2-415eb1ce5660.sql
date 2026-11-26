
-- Add missing brands
INSERT INTO public.vehicle_brands (name, slug) VALUES
  ('GAC', 'gac'),
  ('Leapmotor', 'leapmotor'),
  ('Polestar', 'polestar'),
  ('Cupra', 'cupra'),
  ('Forthing', 'forthing'),
  ('XPeng', 'xpeng'),
  ('Maxus', 'maxus'),
  ('Dongfeng', 'dongfeng'),
  ('Foton', 'foton'),
  ('Farizon', 'farizon'),
  ('JMEV', 'jmev')
ON CONFLICT (name) DO NOTHING;

-- Helper: add models with brand-aware unique slug; type suffix prevents collisions
WITH new_models(brand_name, model_name, model_type, slug_suffix) AS (
  VALUES
    -- GAC
    ('GAC','GS4','phev','phev'),
    ('GAC','GS4 Plus','hibrido','hibrido'),
    ('GAC','GS3 Power','hibrido','hibrido'),
    ('GAC','Emkoo HEV','hibrido','hibrido'),
    ('GAC','GS8','hibrido','hibrido'),
    ('GAC','M8 PHEV','phev','phev'),
    -- Leapmotor
    ('Leapmotor','T03','eletrico','eletrico'),
    ('Leapmotor','C10','eletrico','eletrico'),
    ('Leapmotor','C10 REEV','phev','phev'),
    ('Leapmotor','C16','eletrico','eletrico'),
    ('Leapmotor','B10','eletrico','eletrico'),
    -- Polestar
    ('Polestar','2','eletrico','eletrico'),
    ('Polestar','3','eletrico','eletrico'),
    ('Polestar','4','eletrico','eletrico'),
    -- Cupra
    ('Cupra','Tavascan','eletrico','eletrico'),
    ('Cupra','Born','eletrico','eletrico'),
    ('Cupra','Formentor VZ5 PHEV','phev','phev'),
    -- Forthing
    ('Forthing','Friday','phev','phev'),
    ('Forthing','T5 EVO','hibrido','hibrido'),
    -- XPeng
    ('XPeng','G6','eletrico','eletrico'),
    ('XPeng','G9','eletrico','eletrico'),
    ('XPeng','P7','eletrico','eletrico'),
    -- Maxus
    ('Maxus','eDeliver 3','eletrico','eletrico'),
    ('Maxus','eDeliver 9','eletrico','eletrico'),
    ('Maxus','T90 EV','eletrico','eletrico'),
    ('Maxus','Mifa 9','eletrico','eletrico'),
    -- Dongfeng
    ('Dongfeng','Box','eletrico','eletrico'),
    ('Dongfeng','007','eletrico','eletrico'),
    -- Foton
    ('Foton','eAumark','eletrico','eletrico'),
    -- Farizon
    ('Farizon','SuperVAN','eletrico','eletrico'),
    -- JMEV
    ('JMEV','EV3','eletrico','eletrico'),
    -- BYD adds
    ('BYD','Atto 2','eletrico','atto2-eletrico'),
    ('BYD','Han DM-i','phev','handmi-phev'),
    ('BYD','Yuan Pro','eletrico','yuanpro-eletrico'),
    ('BYD','Song Pro DM-i','phev','songpro-phev'),
    ('BYD','Sea Lion 05','phev','sealion5-phev'),
    -- Toyota
    ('Toyota','bZ3','eletrico','eletrico'),
    ('Toyota','Prius','phev','phev'),
    ('Toyota','Hilux Mild Hybrid','hibrido','mhev'),
    ('Toyota','Camry Hybrid','hibrido','camry-hibrido'),
    -- Volvo
    ('Volvo','EX30 Cross Country','eletrico','crosscountry-eletrico'),
    -- Volkswagen
    ('Volkswagen','ID.5','eletrico','eletrico'),
    ('Volkswagen','ID.7','eletrico','eletrico'),
    ('Volkswagen','ID.Buzz','eletrico','eletrico'),
    ('Volkswagen','Golf GTE','phev','phev'),
    ('Volkswagen','Touareg eHybrid','phev','touareg-phev'),
    -- Mercedes-Benz
    ('Mercedes-Benz','EQE','eletrico','eletrico'),
    ('Mercedes-Benz','EQE SUV','eletrico','suv-eletrico'),
    ('Mercedes-Benz','EQV','eletrico','eletrico'),
    ('Mercedes-Benz','GLC 300e','phev','glc-phev'),
    ('Mercedes-Benz','GLE 400e','phev','gle-phev'),
    ('Mercedes-Benz','CLA EV','eletrico','cla-eletrico'),
    ('Mercedes-Benz','A 250e','phev','a250-phev'),
    -- BMW
    ('BMW','i5 Touring','eletrico','i5touring-eletrico'),
    ('BMW','XM','phev','xm-phev'),
    ('BMW','M5 PHEV','phev','m5-phev'),
    -- Audi
    ('Audi','Q6 e-tron','eletrico','q6-eletrico'),
    ('Audi','A6 e-tron','eletrico','a6-eletrico'),
    ('Audi','SQ8 e-tron','eletrico','sq8-eletrico'),
    -- Porsche
    ('Porsche','Macan Electric','eletrico','eletrico'),
    ('Porsche','Cayenne E-Hybrid','phev','cayenne-phev'),
    ('Porsche','Panamera E-Hybrid','phev','panamera-phev'),
    ('Porsche','911 GTS Hybrid','hibrido','911-hibrido'),
    -- Mini
    ('Mini','Aceman','eletrico','eletrico'),
    ('Mini','Countryman Electric','eletrico','countryman-eletrico'),
    -- Renault
    ('Renault','Megane E-Tech','eletrico','megane-eletrico'),
    ('Renault','Scenic E-Tech','eletrico','scenic-eletrico'),
    ('Renault','Captur E-Tech','hibrido','captur-hibrido'),
    ('Renault','Kardian Hybrid','hibrido','kardian-hibrido'),
    -- Peugeot
    ('Peugeot','e-308','eletrico','e308-eletrico'),
    ('Peugeot','e-3008','eletrico','e3008-eletrico'),
    ('Peugeot','408 Hybrid','phev','408-phev'),
    ('Peugeot','e-Partner','eletrico','epartner-eletrico'),
    -- Fiat
    ('Fiat','Topolino','eletrico','topolino-eletrico'),
    ('Fiat','Grande Panda EV','eletrico','grandepanda-eletrico'),
    ('Fiat','Fastback Hybrid','hibrido','fastback-hibrido'),
    -- Citroën
    ('Citroën','Basalt Hybrid','hibrido','basalt-hibrido'),
    ('Citroën','ë-C3 Aircross','eletrico','c3aircross-eletrico'),
    -- Jeep
    ('Jeep','Wagoneer S','eletrico','wagoneers-eletrico'),
    ('Jeep','Recon','eletrico','recon-eletrico'),
    -- Nissan
    ('Nissan','Ariya','eletrico','ariya-eletrico'),
    ('Nissan','Kicks e-Power','hibrido','kicks-epower'),
    ('Nissan','Sentra e-Power','hibrido','sentra-epower'),
    -- Honda
    ('Honda','Prologue','eletrico','prologue-eletrico'),
    ('Honda','ZR-V Hybrid','hibrido','zrv-hibrido'),
    -- Hyundai
    ('Hyundai','Inster','eletrico','inster-eletrico'),
    ('Hyundai','Kona Hybrid','hibrido','kona-hibrido'),
    ('Hyundai','Ioniq 9','eletrico','ioniq9-eletrico'),
    -- Kia
    ('Kia','EV3','eletrico','ev3-eletrico'),
    ('Kia','EV9','eletrico','ev9-eletrico'),
    ('Kia','EV4','eletrico','ev4-eletrico'),
    ('Kia','Niro EV','eletrico','niro-eletrico'),
    ('Kia','Niro Hybrid','hibrido','niro-hibrido'),
    ('Kia','Sorento PHEV','phev','sorento-phev'),
    ('Kia','Sportage Hybrid','hibrido','sportage-hibrido'),
    -- Chery
    ('Chery','Tiggo 7 Pro Max PHEV','phev','tiggo7promax-phev'),
    ('Chery','Tiggo 8 Pro Max PHEV','phev','tiggo8promax-phev'),
    -- GWM
    ('GWM','Wey 03','phev','wey03-phev'),
    ('GWM','Wey 05','phev','wey05-phev'),
    ('GWM','Wey 07','phev','wey07-phev'),
    ('GWM','Wey 08','phev','wey08-phev'),
    ('GWM','Tank 400 HEV','hibrido','tank400-hibrido'),
    ('GWM','Tank 700 Hi4-T','phev','tank700-phev'),
    ('GWM','Ora 07','eletrico','ora07-eletrico'),
    -- Jaecoo
    ('Jaecoo','J6 EV','eletrico','j6-eletrico'),
    -- Omoda
    ('Omoda','7','phev','omoda7-phev'),
    -- Lexus
    ('Lexus','LBX','hibrido','lbx-hibrido'),
    ('Lexus','RZ 450e','eletrico','rz-eletrico'),
    ('Lexus','RX 450h+','phev','rx450-phev'),
    ('Lexus','UX 300e','eletrico','ux-eletrico'),
    ('Lexus','NX 450h+','phev','nx450-phev'),
    -- Mitsubishi
    ('Mitsubishi','Outlander PHEV','phev','outlander-phev'),
    -- Tesla
    ('Tesla','Cybertruck','eletrico','cybertruck-eletrico'),
    -- Smart
    ('Smart','#1','eletrico','hashtag1-eletrico'),
    ('Smart','#3','eletrico','hashtag3-eletrico'),
    ('Smart','#5','eletrico','hashtag5-eletrico'),
    -- Lynk & Co
    ('Lynk & Co','02','eletrico','02-eletrico'),
    ('Lynk & Co','06','phev','06-phev'),
    ('Lynk & Co','08','phev','08-phev'),
    ('Lynk & Co','09','phev','09-phev'),
    -- Mazda
    ('Mazda','MX-30','eletrico','mx30-eletrico'),
    ('Mazda','CX-60 PHEV','phev','cx60-phev'),
    ('Mazda','CX-90 PHEV','phev','cx90-phev'),
    -- Land Rover
    ('Land Rover','Range Rover Sport PHEV','phev','rrsport-phev'),
    ('Land Rover','Defender 110 PHEV','phev','defender-phev'),
    -- Jeep extras
    ('Jeep','Avenger 4xe','phev','avenger-phev'),
    -- Subaru
    ('Subaru','Solterra','eletrico','solterra-eletrico'),
    -- Suzuki
    ('Suzuki','eVitara','eletrico','evitara-eletrico')
)
INSERT INTO public.vehicle_models (brand_id, name, slug, type)
SELECT b.id, nm.model_name, b.slug || '-' || regexp_replace(lower(nm.slug_suffix), '[^a-z0-9]+', '-', 'g'), nm.model_type
FROM new_models nm
JOIN public.vehicle_brands b ON b.name = nm.brand_name
ON CONFLICT (slug) DO NOTHING;
