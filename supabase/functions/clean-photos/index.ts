// Deletes files nobody can see any more, from every bucket. Runs every hour from .github/workflows/clean-photos.yml.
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

  const { data, error } = await supabase.rpc('take_dead_files');
  if (error) {
    console.error('Could not list dead files', error);
    return Response.json({ error: 'could not list files' }, { status: 500 });
  }
  const dead = data as { bucket: string; file: string }[];
  let failed = false;
  for (const bucket of new Set(dead.map((row) => row.bucket))) {
    const files = dead.filter((row) => row.bucket === bucket).map((row) => row.file);
    const { error: removeError } = await supabase.storage.from(bucket).remove(files);
    if (removeError) {
      // The files are still there, so the next run finds them again.
      console.error('Could not delete files', bucket, removeError);
      failed = true;
    }
  }
  if (failed) return Response.json({ error: 'could not delete files' }, { status: 500 });
  return Response.json({ deleted: dead.length });
});
