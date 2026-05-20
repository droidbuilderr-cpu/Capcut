// Port of viral_shorts/cognition/seeds.py — viral patterns + 20 starter human facts.
// Kept in lockstep with the Python module so the CLI and the web studio share knowledge.

import type { Fact, Pattern } from "./types";

export const VIRAL_PATTERNS: Pattern[] = [
  {
    id: "p_hook3s",
    title: "Hook in the first 3 seconds",
    content:
      "The first 8-12 words decide retention. Open with a specific, concrete promise or contradiction (e.g. 'Your tongue print is more unique than your fingerprint.'). Avoid 'Hey guys' or any throat-clearing.",
    tags: ["hook", "retention"],
  },
  {
    id: "p_curiosity",
    title: "Curiosity gap structure",
    content:
      "Hook → tease (what you DON'T expect) → reveal (the fact) → amplifier (a wilder consequence) → soft CTA. Never give the punchline first.",
    tags: ["structure", "curiosity"],
  },
  {
    id: "p_numlead",
    title: "Number-led hooks outperform",
    content:
      "Hooks that contain a precise number ('37 trillion cells', '0.2 seconds') outperform vague ones. Specificity = credibility = retention.",
    tags: ["hook", "specificity"],
  },
  {
    id: "p_pacing",
    title: "Pacing for Shorts",
    content:
      "Target 2.6-3.0 spoken words per second. Total length 25-50 seconds. Under 20s feels rushed; over 55s loses the algorithm boost.",
    tags: ["pacing", "length"],
  },
  {
    id: "p_interrupts",
    title: "Pattern interrupts every ~6 seconds",
    content:
      "Insert a beat change every 5-7 seconds: a 'But here's the wild part', a rhetorical question, or a sudden number. This resets the viewer's drift.",
    tags: ["retention", "structure"],
  },
  {
    id: "p_cta",
    title: "End on a comment-bait",
    content:
      "Last line should be a low-stakes question viewers feel compelled to answer ('Did you know this?' / 'Which one shocked you most?'). Comments are the strongest engagement signal.",
    tags: ["cta", "engagement"],
  },
  {
    id: "p_concrete",
    title: "Concrete > abstract language",
    content:
      "'Your stomach replaces its lining every 3 days' beats 'your stomach regenerates'. Use measurable, sensory language. Numbers, time spans, body parts > generalities.",
    tags: ["script"],
  },
  {
    id: "p_oneidea",
    title: "One fact, one Short",
    content:
      "Top-performing fact Shorts focus on a SINGLE startling claim and milk it. Multi-fact lists dilute retention unless they share one tight theme.",
    tags: ["structure"],
  },
  {
    id: "p_title",
    title: "Title formula",
    content:
      "Title = the hook itself, max 60 chars, no clickbait emoji at start. Place 1 strategic emoji at the end if it matches the fact.",
    tags: ["metadata", "title"],
  },
  {
    id: "p_hashtags",
    title: "Hashtag stack",
    content:
      "Use 3-5 hashtags: #shorts plus 2-3 niche ones (#humanbody, #facts, #brain, #didyouknow). More than 5 = de-ranked.",
    tags: ["metadata", "hashtags"],
  },
];

export const HUMAN_FACTS: Fact[] = [
  {
    id: "f_stomach_lining",
    title: "Your stomach lining renews every 3-5 days",
    content:
      "If it didn't, your own stomach acid would digest it. The cells lining your stomach die in their millions every minute and are replaced. In one week, your stomach is essentially a new organ.",
    tags: ["biology", "digestion", "regeneration"],
  },
  {
    id: "f_glow",
    title: "Humans glow in the dark",
    content:
      "Our bodies emit a tiny amount of visible light from metabolic reactions, about 1000 times weaker than what the human eye can detect. We are literally bioluminescent.",
    tags: ["biology", "weird"],
  },
  {
    id: "f_brain_energy",
    title: "Your brain uses about 20% of your energy",
    content:
      "Despite weighing only about 2% of your body weight, the brain consumes around 20% of your daily calories — about 320 kcal a day, just to think and keep you alive.",
    tags: ["brain", "energy"],
  },
  {
    id: "f_morning_taller",
    title: "You are slightly taller in the morning",
    content:
      "Spinal discs decompress overnight, making you about 1-2 cm taller when you wake up than when you go to bed. By evening, gravity has squeezed them flat again.",
    tags: ["body", "weird"],
  },
  {
    id: "f_tongueprint",
    title: "Tongue prints are unique",
    content:
      "Like fingerprints, every human's tongue has a unique pattern of bumps and ridges. Some forensic researchers have proposed using tongue prints for biometric ID.",
    tags: ["biology", "unique"],
  },
  {
    id: "f_smells",
    title: "Your nose can remember 50,000 scents",
    content:
      "The human olfactory system can identify roughly 50,000 distinct smells, and a single scent can recall a memory faster than any other sense — straight to the limbic system.",
    tags: ["senses", "memory"],
  },
  {
    id: "f_skin_shed",
    title: "You shed your skin completely every 27 days",
    content:
      "About 30,000 to 40,000 skin cells fall off your body every minute. By the time you are 70, you will have shed about 47 kg (105 lb) of dead skin in your life.",
    tags: ["skin", "regeneration"],
  },
  {
    id: "f_bone_strength",
    title: "Your bones are stronger than steel by weight",
    content:
      "Pound for pound, human bone is roughly 5 times stronger than steel of the same mass. A cubic inch of bone can withstand the weight of about five pickup trucks.",
    tags: ["bones", "strength"],
  },
  {
    id: "f_heartbeat",
    title: "Your heart beats about 100,000 times a day",
    content:
      "Your heart pumps about 7,500 liters of blood every single day, contracting around 100,000 times. Over an 80-year life, that's about 3 billion beats with no rest.",
    tags: ["heart", "circulation"],
  },
  {
    id: "f_cells",
    title: "You have 37.2 trillion cells",
    content:
      "The most precise estimate, published in 2013, puts the human body at about 37.2 trillion cells, each performing a specialized job, all derived from a single fertilized egg.",
    tags: ["cells", "scale"],
  },
  {
    id: "f_image_speed",
    title: "Your brain processes images in 13 milliseconds",
    content:
      "MIT researchers found the human brain can identify the meaning of an image in as little as 13 ms. That's faster than a single frame of a 60 fps movie.",
    tags: ["brain", "speed", "vision"],
  },
  {
    id: "f_goosebumps",
    title: "Goosebumps are an evolutionary leftover",
    content:
      "When you get goosebumps, the muscles around your hair follicles contract — useful when we had thick fur to puff up against cold or predators. Now it's just a memory in your skin.",
    tags: ["evolution", "skin"],
  },
  {
    id: "f_forgetting",
    title: "You forget 50% of new info within an hour",
    content:
      "The 'forgetting curve' from Hermann Ebbinghaus shows that without active recall, humans lose about 50% of new information within an hour and 70% within 24 hours.",
    tags: ["memory", "brain"],
  },
  {
    id: "f_baby_bones",
    title: "Babies have 100 more bones than adults",
    content:
      "Newborns have about 300 bones; adults have 206. Many fuse together as we grow — like the skull plates and the bones in the spine.",
    tags: ["bones", "babies"],
  },
  {
    id: "f_dna_sun",
    title: "Your DNA stretched out reaches the sun and back",
    content:
      "If you uncoiled the DNA inside every cell of your body and laid it end to end, it would stretch about 110 billion km — enough to reach the sun and back hundreds of times.",
    tags: ["dna", "scale"],
  },
  {
    id: "f_saliva",
    title: "You make 1 to 1.5 liters of saliva a day",
    content:
      "Your salivary glands produce about 1 to 1.5 liters of saliva every day. Across a lifetime, that's enough to fill two large swimming pools.",
    tags: ["body", "scale"],
  },
  {
    id: "f_eye_muscles",
    title: "Your eye muscles move 100,000 times a day",
    content:
      "Your extraocular muscles are the most active muscles in your body. They make about 100,000 micro-movements every day, even while you sleep — during REM.",
    tags: ["eyes", "muscles"],
  },
  {
    id: "f_tears",
    title: "Crying releases stress hormones",
    content:
      "Emotional tears actually contain higher concentrations of stress hormones like cortisol than reflex tears. Crying is a literal biochemical release valve.",
    tags: ["emotion", "biology"],
  },
  {
    id: "f_gut_brain",
    title: "Your gut has its own brain",
    content:
      "The enteric nervous system in your gut contains about 500 million neurons — more than the spinal cord. It can operate independently of the brain, and produces 90% of your body's serotonin.",
    tags: ["gut", "brain"],
  },
  {
    id: "f_nail_growth",
    title: "Fingernails grow faster on your dominant hand",
    content:
      "Nails grow about 3.5 mm per month, and faster on the hand you use most — possibly because more blood flow stimulates the nail bed.",
    tags: ["body", "growth"],
  },
];

export function factById(id: string): Fact | undefined {
  return HUMAN_FACTS.find((f) => f.id === id);
}

export function patternsByIds(ids: string[]): Pattern[] {
  const set = new Set(ids);
  return VIRAL_PATTERNS.filter((p) => set.has(p.id));
}
