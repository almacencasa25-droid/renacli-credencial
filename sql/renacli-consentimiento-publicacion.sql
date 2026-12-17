create or replace function public.renacli_cambiar_publicacion(p_id bigint,p_device text,p_autoriza boolean)
returns text
language plpgsql security invoker set search_path=''
as $$
declare
  v_m record;
  v_cred record;
begin
  if p_id is null or p_id<=0 or p_device is null or length(p_device)<8 or p_autoriza is null then return 'datos'; end if;
  select habilitada,dispositivo_id into v_cred
  from public.credenciales_app_tecnico where matriculado_id=p_id for update;
  if not found or v_cred.habilitada is distinct from true or v_cred.dispositivo_id is distinct from p_device then return 'sesion'; end if;
  select numero_matricula,acepta_reglamento,acepta_privacidad,fecha_aceptacion_terminos,autoriza_publicacion,version_reglamento,version_privacidad
  into v_m from public.matriculados where id=p_id for update;
  if not found or v_m.numero_matricula is null then return 'sesion'; end if;
  if v_m.acepta_reglamento is distinct from true or v_m.acepta_privacidad is distinct from true or v_m.fecha_aceptacion_terminos is null or v_m.version_reglamento is distinct from '1.1' or v_m.version_privacidad is distinct from '1.0' then return 'terminos'; end if;
  if v_m.autoriza_publicacion is not distinct from p_autoriza then return 'ok'; end if;
  update public.matriculados set autoriza_publicacion=p_autoriza where id=p_id;
  insert into public.historial_consentimientos(matriculado_id,acepta_reglamento,acepta_privacidad,autoriza_publicacion,version_reglamento,version_privacidad,fecha_aceptacion,dispositivo_id,origen)
  values(p_id,true,true,p_autoriza,v_m.version_reglamento,v_m.version_privacidad,now(),p_device,'app_tecnico_publicacion');
  return 'ok';
end;
$$;
revoke all on function public.renacli_cambiar_publicacion(bigint,text,boolean) from public,anon,authenticated;
grant execute on function public.renacli_cambiar_publicacion(bigint,text,boolean) to service_role;
grant insert (matriculado_id,acepta_reglamento,acepta_privacidad,autoriza_publicacion,version_reglamento,version_privacidad,fecha_aceptacion,dispositivo_id,origen) on public.historial_consentimientos to service_role;
