-- Site de demonstração usado pelo próprio site institucional (CLUVINO_SITE_ID).
-- O usuário interno tem senha_hash "!": nenhuma senha produz esse valor, então ninguém entra nessa conta.
insert into usuarios (id, nome, email, senha_hash, email_verificado_em)
values ('00000000-0000-4000-8000-000000000001', 'Cluvino (interno)', 'interno@cluvino.invalid', '!', now());

insert into sites (id, usuario_id, nome, dominio, config)
values ('cluvinoo', '00000000-0000-4000-8000-000000000001', 'Site do Cluvino', 'cluvino.com', '{}'::jsonb);
