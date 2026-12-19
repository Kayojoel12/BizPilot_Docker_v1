-- Les fonctions de l'option Scan ne sont appelables que par des personnes connectées
revoke all on function public.option_scan_active(uuid) from public, anon;
grant execute on function public.option_scan_active(uuid) to authenticated;
revoke all on function public.mon_option_scan() from public, anon;
grant execute on function public.mon_option_scan() to authenticated;
