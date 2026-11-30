-- Libera um usuario como DONO do painel. Rode UMA vez no editor SQL do Supabase,
-- depois de criar o usuario em Authentication > Users e de aplicar as migrations.
-- Troque o e-mail abaixo pelo e-mail do dono. Nao ha senha nem chave neste arquivo.
insert into public.staff (user_id, role)
select id, 'dono' from auth.users where lower(email) = lower('troque-por-email-do-dono@exemplo.com')
on conflict (user_id) do update set role = 'dono';

-- Confere: deve listar 1 linha.
select u.email, s.role from public.staff s join auth.users u on u.id = s.user_id;
