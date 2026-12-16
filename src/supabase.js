import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://vfzndfbvxaueasymllac.supabase.co'
const supabasePublishableKey = 'sb_publishable_6vjjKa653BDykEUOaolq1g_yenKMvNe'

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey
)