alter table dq_private.links add column matches bigint not null default 0,
 add column best integer not null default 0,
 add column receipts text[] not null default '{}';
update dq_private.links set best=days where days>0;
create or replace function public.dropq_social(op text, arg text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 peer uuid;
 today date:=(now() at time zone 'Asia/Baku')::date;
begin
 if me is null then raise exception 'authentication required'; end if;
 if op='profile' then
  insert into dq_private.players(uid,nick) values(me,trim(arg))
    on conflict(uid) do update set nick=excluded.nick;
 elsif op='delete' then
  delete from dq_private.players where uid=me;
  return null;
 elsif op='play' then
  if arg is null or arg !~ '^[a-zA-Z0-9_-]{22}$' then raise exception 'invalid match'; end if;
  perform pg_advisory_xact_lock(hashtextextended(arg,1927));
  update dq_private.players set played=today,last_ticket=md5(arg) where uid=me;
  update dq_private.links l set
   matches=l.matches+1,
   receipts=case when l.last_day=today then array_append(l.receipts,md5(arg)) else array[md5(arg)] end,
   days=case when l.last_day=today then l.days when l.last_day=today-1 then l.days+1 else 1 end,
   best=greatest(l.best,case when l.last_day=today then l.days when l.last_day=today-1 then l.days+1 else 1 end),last_day=today
   where me in (l.a,l.b) and l.accepted
   and (l.last_day is distinct from today or (cardinality(l.receipts)<500 and not(md5(arg)=any(l.receipts))))
   and exists(select from dq_private.players p where p.uid=case when l.a=me then l.b else l.a end
     and p.played=today and p.last_ticket=md5(arg));
 elsif op in ('invite','accept','remove') then
  select uid into peer from dq_private.players where code=upper(trim(arg));
  if peer is null or peer=me then raise exception 'invalid friend'; end if;
  if op='invite' then
   if (select count(*) from dq_private.links where sender=me and not accepted)>=25 then raise exception 'too many invites'; end if;
   insert into dq_private.links(a,b,sender) values(least(me,peer),greatest(me,peer),me) on conflict do nothing;
  elsif op='accept' then
   update dq_private.links set accepted=true
     where a=least(me,peer) and b=greatest(me,peer) and sender=peer and not accepted;
   if not found then raise exception 'no request'; end if;
  else
   delete from dq_private.links where a=least(me,peer) and b=greatest(me,peer);
  end if;
 elsif op is distinct from 'list' then raise exception 'unknown operation'; end if;
 return (select jsonb_build_object('nick',u.nick,'code',u.code,'friends',coalesce((
  select jsonb_agg(jsonb_build_object('nick',p.nick,'code',p.code,'accepted',l.accepted,'incoming',l.sender<>me,
    'best',l.best,'matches',l.matches,'days',case when l.last_day>=today-1 then l.days else 0 end,'today',l.last_day=today) order by p.nick)
    from dq_private.links l join dq_private.players p on p.uid=case when l.a=me then l.b else l.a end
    where me in (l.a,l.b)
  ),'[]'::jsonb)) from dq_private.players u where u.uid=me);
end $$;
revoke all on function public.dropq_social(text,text) from public,anon,authenticated;
grant execute on function public.dropq_social(text,text) to authenticated;
