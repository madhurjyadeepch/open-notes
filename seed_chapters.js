
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://shewonxwknavrhezufty.supabase.co';
const supabaseKey = 'sb_publishable_wbJ7zCniUgoynTNFndPEnQ_uzMOVi4W';

const supabase = createClient(supabaseUrl, supabaseKey);

async function seedChapters() {
    console.log("Fetching subjects...");
    const { data: subjects, error } = await supabase.from('subjects').select('*');

    if (error) {
        console.error("Error fetching subjects:", error);
        return;
    }

    if (!subjects || subjects.length === 0) {
        console.log("No subjects found. Create classes/subjects first.");
        return;
    }

    console.log(`Found ${subjects.length} subjects. Checking chapters...`);

    for (const subject of subjects) {
        // Check if chapters exist
        const { count } = await supabase
            .from('chapters')
            .select('*', { count: 'exact', head: true })
            .eq('subject_id', subject.id);

        if (count === 0) {
            console.log(`Seeding chapters for subject: ${subject.name}`);
            const chapters = [
                { name: 'Unit 1: Introduction', subject_id: subject.id },
                { name: 'Unit 2: Core Concepts', subject_id: subject.id },
                { name: 'Unit 3: Advanced Topics', subject_id: subject.id },
                { name: 'Unit 4: Case Studies', subject_id: subject.id },
                { name: 'Unit 5: Conclusion', subject_id: subject.id },
            ];

            const { error: insertError } = await supabase.from('chapters').insert(chapters);
            if (insertError) console.error(`Failed to insert for ${subject.name}:`, insertError);
            else console.log(`  Added 5 chapters.`);
        } else {
            console.log(`Subject ${subject.name} already has ${count} chapters.`);
        }
    }
    console.log("Done!");
}

seedChapters();
