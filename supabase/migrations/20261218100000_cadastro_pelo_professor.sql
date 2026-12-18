-- Cadastro 100% feito pelo professor.
-- O aluno nao se cadastra mais: o professor informa o e-mail (Google) dele no cadastro
-- e, no primeiro login, o app liga o acesso ao cadastro pelo e-mail confirmado.
-- O agendamento de horarios pelo aluno tambem sai: a presenca e lancada pelo professor.

-- 1. E-mail do aluno (Google) e unicidade sem diferenciar maiusculas
alter table public.aluno add column if not exists email text;

-- Quem ja tem acesso: copia o e-mail da conta Google para o cadastro
update public.aluno a
set email = lower(u.email)
from public.perfil_usuario p
join auth.users u on u.id = p.user_id
where p.aluno_id = a.id
  and a.email is null
  and u.email is not null;

create unique index if not exists aluno_email_unico on public.aluno (lower(email));

-- 2. Liga o login ao cadastro pelo e-mail confirmado pelo Google
create or replace function public.vincular_meu_acesso()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_email text;
  v_confirmado timestamptz;
  v_aluno_id uuid;
begin
  if auth.uid() is null then
    return 'ERRO: Usuário não autenticado.';
  end if;

  if exists (select 1 from perfil_usuario where user_id = auth.uid()) then
    return 'OK';
  end if;

  select lower(email), email_confirmed_at
    into v_email, v_confirmado
  from auth.users
  where id = auth.uid();

  if v_email is null or v_confirmado is null then
    return 'ERRO: E-mail não confirmado.';
  end if;

  select a.id into v_aluno_id
  from aluno a
  where lower(a.email) = v_email
    and not exists (select 1 from perfil_usuario p where p.aluno_id = a.id)
  limit 1;

  if v_aluno_id is null then
    return 'ERRO: E-mail não cadastrado.';
  end if;

  insert into perfil_usuario (user_id, papel, aluno_id, status)
  values (auth.uid(), 'aluno', v_aluno_id, 'aprovado');

  return 'OK';
end;
$$;

revoke execute on function public.vincular_meu_acesso() from public, anon;
grant execute on function public.vincular_meu_acesso() to authenticated;

-- 3. Fecha o autocadastro e o agendamento feito pelo aluno
drop function if exists public.cadastrar_aluno_pendente(text, text, text, date, text);
drop function if exists public.escolher_meu_horario(text, text);
drop function if exists public.cancelar_meu_horario(uuid);
drop function if exists public.meus_horarios();

-- 4. Aviso semanal de segunda-feira ("agende seus treinos"):
--    rode a consulta abaixo, ache o job e desligue com cron.unschedule('<nome do job>').
-- select jobid, jobname, schedule, command from cron.job;
-- select cron.unschedule('<nome do job>');
