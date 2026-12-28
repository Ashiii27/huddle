// Deletes photo files nobody can see any more. Runs every hour from .github/workflows/clean-photos.yml.
//
// It has to be a function: deleting a file properly needs the Storage API and the project's secret key,
// and that key must never reach the app. It takes no input and only ever deletes what the database says
// is dead, so calling it early or twice does no harm.
import { createClient } from 'npm:@supabase/supabase-js@2';

/** The project's own secret key. Supabase provides it to functions, under one of two names. */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  return (keys && JSON.parse(keys).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

Deno.serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());

  const { data: files, error } = await supabase.rpc('take_dead_photos');
  if (error) {
    console.error('Could not list dead photos', error);
    return Response.json({ error: 'could not list photos' }, { status: 500 });
  }
  if (files.length > 0) {
    const { error: removeError } = await supabase.storage.from('photos').remove(files);
    if (removeError) {
      // The files are still there, so the next run finds them again.
      console.error('Could not delete photos', removeError);
      return Response.json({ error: 'could not delete photos' }, { status: 500 });
    }
  }
  return Response.json({ deleted: files.length });
});
