import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://shewonxwknavrhezufty.supabase.co';
const supabaseKey = 'sb_publishable_wbJ7zCniUgoynTNFndPEnQ_uzMOVi4W';

export const supabase = createClient(supabaseUrl, supabaseKey);
