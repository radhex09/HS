export interface TodPromptItem {
  id: string;
  kind: 'TRUTH' | 'DARE';
  prompt: string;
  category: 'friendly' | 'fun' | 'creative';
}

export const TOD_PROMPTS: TodPromptItem[] = [
  // TRUTHS (age-appropriate, fun, social)
  { id: 't1', kind: 'TRUTH', prompt: 'What is the most unexpected skill you are surprisingly proud of?', category: 'friendly' },
  { id: 't2', kind: 'TRUTH', prompt: 'If you could instantly master one musical instrument tonight, which would you pick and why?', category: 'friendly' },
  { id: 't3', kind: 'TRUTH', prompt: 'What is a harmless habit you have that always makes your friends laugh?', category: 'fun' },
  { id: 't4', kind: 'TRUTH', prompt: 'Which movie or series scene do you still quote way too often?', category: 'fun' },
  { id: 't5', kind: 'TRUTH', prompt: 'What is the best piece of advice someone gave you that actually stuck?', category: 'friendly' },
  { id: 't6', kind: 'TRUTH', prompt: 'If you had to live inside one game world for a week, which one would you choose?', category: 'creative' },
  { id: 't7', kind: 'TRUTH', prompt: 'What is the funniest misunderstanding you have ever been part of?', category: 'fun' },
  { id: 't8', kind: 'TRUTH', prompt: 'What small everyday luxury instantly puts you in a great mood?', category: 'friendly' },
  { id: 't9', kind: 'TRUTH', prompt: 'If you could redesign your dream hangout room with zero budget limits, what is the centerpiece?', category: 'creative' },
  { id: 't10', kind: 'TRUTH', prompt: 'Who in this room would survive the longest on a deserted island, and why?', category: 'fun' },
  { id: 't11', kind: 'TRUTH', prompt: 'What was your very first username or gamer tag?', category: 'fun' },
  { id: 't12', kind: 'TRUTH', prompt: 'What song do you secretly know every single word to?', category: 'fun' },
  { id: 't13', kind: 'TRUTH', prompt: 'If you could travel back to witness one live concert in history, which artist would it be?', category: 'creative' },
  { id: 't14', kind: 'TRUTH', prompt: 'What is a food combination you love that confuses everyone else?', category: 'fun' },
  { id: 't15', kind: 'TRUTH', prompt: 'Which classic board game brings out your most competitive side?', category: 'friendly' },
  { id: 't16', kind: 'TRUTH', prompt: 'If you could teleport anywhere for the next two hours, where are you going?', category: 'creative' },
  { id: 't17', kind: 'TRUTH', prompt: 'What is the most memorable compliment a stranger has ever given you?', category: 'friendly' },
  { id: 't18', kind: 'TRUTH', prompt: 'What app on your phone do you open most often without even thinking about it?', category: 'fun' },
  { id: 't19', kind: 'TRUTH', prompt: 'If your life had a theme song that played every time you walked into a room, what would it be?', category: 'creative' },
  { id: 't20', kind: 'TRUTH', prompt: 'What is one hobby you have always wanted to try but have not started yet?', category: 'friendly' },
  { id: 't21', kind: 'TRUTH', prompt: 'What is the boldest spontaneous plan you ever said yes to?', category: 'fun' },
  { id: 't22', kind: 'TRUTH', prompt: 'If you could swap wardrobes with any fictional character, who gets picked?', category: 'creative' },
  { id: 't23', kind: 'TRUTH', prompt: 'What is the funniest text autocorrect fail you have ever sent?', category: 'fun' },
  { id: 't24', kind: 'TRUTH', prompt: 'Which teammate in this lobby would you trust to pick the playlist for a 6-hour road trip?', category: 'friendly' },
  { id: 't25', kind: 'TRUTH', prompt: 'What childhood cartoon still holds up way better than it should?', category: 'friendly' },
  { id: 't26', kind: 'TRUTH', prompt: 'What is the weirdest dream you can still remember clearly?', category: 'creative' },
  { id: 't27', kind: 'TRUTH', prompt: 'If you won a mystery weekend trip tomorrow, would you rather land in snow mountains or a quiet beach?', category: 'friendly' },
  { id: 't28', kind: 'TRUTH', prompt: 'What is one tiny win from this week you have not celebrated yet?', category: 'friendly' },

  // DARES (clean, age-appropriate, fun for groups)
  { id: 'd1', kind: 'DARE', prompt: 'Use your most dramatic movie-trailer voice to introduce the player sitting alphabetically after you.', category: 'fun' },
  { id: 'd2', kind: 'DARE', prompt: 'Speak without using the letter E for the next 30 seconds while answering questions.', category: 'creative' },
  { id: 'd3', kind: 'DARE', prompt: 'Balance a lightweight household object on your head for 15 seconds while smiling at the group.', category: 'fun' },
  { id: 'd4', kind: 'DARE', prompt: 'Give every player in this room a creative superhero nickname based on their name.', category: 'creative' },
  { id: 'd5', kind: 'DARE', prompt: 'Act out your favorite hobby in silent charades for 20 seconds until someone guesses it.', category: 'fun' },
  { id: 'd6', kind: 'DARE', prompt: 'Hum the melody of a famous song and give the room 20 seconds to name it.', category: 'fun' },
  { id: 'd7', kind: 'DARE', prompt: 'Recite the alphabet backwards as quickly and cleanly as you can.', category: 'creative' },
  { id: 'd8', kind: 'DARE', prompt: 'Invent a catchy 10-second radio jingle for the HS CREATION game lobby.', category: 'creative' },
  { id: 'd9', kind: 'DARE', prompt: 'Hold a serious news-anchor posture and report a completely ordinary moment from your day as breaking news.', category: 'fun' },
  { id: 'd10', kind: 'DARE', prompt: 'Say "Unique New York, you know you need unique New York" three times fast without tripping.', category: 'fun' },
  { id: 'd11', kind: 'DARE', prompt: 'Compliment three players in this room using only movie titles or poetic metaphors.', category: 'friendly' },
  { id: 'd12', kind: 'DARE', prompt: 'Strike an epic red-carpet pose and freeze like a marble statue for 15 seconds.', category: 'fun' },
  { id: 'd13', kind: 'DARE', prompt: 'Describe your day so far using exactly three dramatic adjectives.', category: 'creative' },
  { id: 'd14', kind: 'DARE', prompt: 'Do 10 energetic jumping jacks or a crisp shoulder stretch to refresh the whole room.', category: 'friendly' },
  { id: 'd15', kind: 'DARE', prompt: 'Deliver a heartfelt 15-second acceptance speech for winning "Best Player in the Room".', category: 'fun' },
  { id: 'd16', kind: 'DARE', prompt: 'Talk in ultra slow-motion like an action hero walking away from a victory for 15 seconds.', category: 'fun' },
  { id: 'd17', kind: 'DARE', prompt: 'Pick the closest object within arm’s reach and pitch it like a luxury product launch.', category: 'creative' },
  { id: 'd18', kind: 'DARE', prompt: 'Count from 1 to 20 substituting the word "CREATE" for every multiple of 3.', category: 'creative' },
  { id: 'd19', kind: 'DARE', prompt: 'Do your best impression of a sports commentator calling the next move in this lobby.', category: 'fun' },
  { id: 'd20', kind: 'DARE', prompt: 'Hold an imaginary trophy and thank three fictional sponsors.', category: 'fun' },
  { id: 'd21', kind: 'DARE', prompt: 'Spell your display name backwards out loud without writing it down.', category: 'friendly' },
  { id: 'd22', kind: 'DARE', prompt: 'Whisper a secret mission statement to the ceiling as if you are a spy in a heist movie.', category: 'fun' },
  { id: 'd23', kind: 'DARE', prompt: 'Make up a two-line rhyming poem about the host of this room.', category: 'creative' },
  { id: 'd24', kind: 'DARE', prompt: 'Pretend you are hosting a cooking show explaining how to make the ultimate toast.', category: 'fun' },
  { id: 'd25', kind: 'DARE', prompt: 'Name five cities starting with the first letter of your display name in 10 seconds.', category: 'friendly' },
  { id: 'd26', kind: 'DARE', prompt: 'Clap out a rhythmic beat for 10 seconds and challenge the next player to match it.', category: 'friendly' },
  { id: 'd27', kind: 'DARE', prompt: 'Give a five-star restaurant review of the last snack you ate.', category: 'creative' },
  { id: 'd28', kind: 'DARE', prompt: 'Stand tall, put hands on hips, and declare your boldest harmless prediction for this week.', category: 'fun' },
];

export function pickTodPrompt(kind: 'TRUTH' | 'DARE', usedIds: string[]): TodPromptItem {
  const pool = TOD_PROMPTS.filter((p) => p.kind === kind);
  const fresh = pool.filter((p) => !usedIds.includes(p.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return candidates[arr[0] % candidates.length];
}
