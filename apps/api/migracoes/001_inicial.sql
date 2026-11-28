-- Esquema inicial do Cluvino.
-- gen_random_uuid() já vem no Postgres desde a versão 13; não instale a extensão pgcrypto (seção S2).

create table usuarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null unique,               -- sempre em minúsculas
  senha_hash text not null,                 -- argon2id; "!" é uma conta sem login possível
  email_verificado_em timestamptz,
  totp_segredo text,                        -- segredo TOTP cifrado (AES-256-GCM) com CHAVE_2FA
  totp_ligado_em timestamptz,
  totp_ultimo_passo bigint,                 -- contra reuso do mesmo código
  criado_em timestamptz not null default now()
);

-- Sessões: id é o HMAC-SHA-256 do ID do cookie, nunca o ID em si (S3).
create table sessoes (
  id text primary key,
  ref uuid not null unique default gen_random_uuid(),  -- identificador público, para listar e encerrar
  usuario_id uuid not null references usuarios(id) on delete cascade,
  agente text,
  criado_em timestamptz not null default now(),
  usado_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index sessoes_usuario on sessoes (usuario_id);

create table recuperacoes (
  token_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  expira_em timestamptz not null,
  usado_em timestamptz
);
create index recuperacoes_usuario on recuperacoes (usuario_id);

create table verificacoes_email (
  token_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  expira_em timestamptz not null,
  usado_em timestamptz,
  email text                                -- preenchido na troca de e-mail: o endereço novo, aplicado ao confirmar
);
create index verificacoes_usuario on verificacoes_email (usuario_id);

-- Códigos de recuperação do 2FA, guardados como hash, uso único.
create table codigos_2fa (
  codigo_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  usado_em timestamptz
);
create index codigos_2fa_usuario on codigos_2fa (usuario_id);

-- Log de auditoria por usuário, mostrado como "atividade recente".
create table auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  acao text not null,
  detalhe text,
  criado_em timestamptz not null default now()
);
create index auditoria_usuario on auditoria (usuario_id, criado_em desc);

create table sites (
  id text primary key,                      -- curto, aleatório e sem ambiguidade, como "k7m2qx9a"
  usuario_id uuid not null references usuarios(id) on delete cascade,
  nome text not null,
  dominio text,
  config jsonb not null,
  visto_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index sites_usuario on sites (usuario_id);

create table deteccoes (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references sites(id) on delete cascade,
  sugestoes jsonb not null,
  criado_em timestamptz not null default now()
);
create index deteccoes_site on deteccoes (site_id);
