-- Todo vive en un esquema propio que la API pública de Supabase no expone.
create schema if not exists inventario;
revoke all on schema inventario from public;
create table if not exists inventario.empresas (
  id uuid primary key default gen_random_uuid(), nombre text not null, activa boolean not null default true,
  v bigint not null default 0, creada timestamptz not null default now()
);
create table if not exists inventario.usuarios (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references inventario.empresas(id),
  nombre text not null, usuario text not null, clave text not null,
  rol text not null check (rol in ('admin','almacen')), dueno boolean not null default false,
  activo boolean not null default true, fallos int not null default 0, bloqueado timestamptz
);
create unique index if not exists usuarios_usuario on inventario.usuarios (lower(usuario));
create index if not exists usuarios_empresa on inventario.usuarios (empresa_id);
create table if not exists inventario.sesiones (
  token text primary key, usuario_id uuid not null references inventario.usuarios(id) on delete cascade, vence timestamptz not null
);
create index if not exists sesiones_usuario on inventario.sesiones (usuario_id);
create table if not exists inventario.docs (
  empresa_id uuid not null references inventario.empresas(id), ruta text not null, datos jsonb, v bigint not null,
  primary key (empresa_id, ruta)
);
create index if not exists docs_version on inventario.docs (empresa_id, v);
create table if not exists inventario.fotos (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references inventario.empresas(id), tipo text not null, datos bytea not null
);
create index if not exists fotos_empresa on inventario.fotos (empresa_id);
create table if not exists inventario.activacion (uno boolean primary key default true check (uno), codigo text not null);
alter table inventario.empresas enable row level security; alter table inventario.usuarios enable row level security;
alter table inventario.sesiones enable row level security; alter table inventario.docs enable row level security;
alter table inventario.fotos enable row level security; alter table inventario.activacion enable row level security;

-- Códigos para recuperar la contraseña: se guardan cifrados y sirven una sola vez.
create table if not exists inventario.recuperacion (
  usuario_id uuid primary key references inventario.usuarios(id) on delete cascade, codigo text not null, vence timestamptz
);
alter table inventario.recuperacion enable row level security;
