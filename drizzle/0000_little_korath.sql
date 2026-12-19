CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barang_hilang" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barang_temuan" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking_ruang" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keadaan_user" (
	"user_id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kegiatan" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "laporan_kerusakan" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifikasi" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paket" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengumuman" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "piket" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "polling" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"dibuat_pada" timestamp DEFAULT now() NOT NULL,
	"diubah_pada" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text DEFAULT 'penghuni' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "keadaan_user" ADD CONSTRAINT "keadaan_user_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;