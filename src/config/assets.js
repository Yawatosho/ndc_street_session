// Paths resolve relative to this module so GitHub Pages repository prefixes work.
const asset=path=>new URL('../../assets/'+path,import.meta.url).href;
const refreshedArt=path=>asset(path+'?v=art-2');
const voiceVersions={
  detective_quiz_correct_01:'48ebab02',
  detective_quiz_correct_04:'056c8126',
  librarian_quiz_correct_01:'72b66552',
  librarian_quiz_correct_02:'9589bb8a',
  librarian_menu_gear_select:'584df79c',
  librarian_menu_bgm_select:'00814096',
};
export const voiceAsset=id=>'audio/voices/'+id+'.flac'+(voiceVersions[id]?'?v='+voiceVersions[id]:'');
const voicePool=(...ids)=>ids.map(voiceAsset);
export const ASSETS={
  background:asset('backgrounds/library.svg'),keyvisual:refreshedArt('keyvisual.webp'),keyvisualNormal:asset('keyvisual_normal.webp'),titleLogo:asset('logo.webp'),
  arcade:{
    background:asset('backgrounds/forecourt.webp'),wordmark:asset('arcade-wordmark.webp'),
    reactions:Object.fromEntries(['detective_correct','detective_miss','detective_combo','detective_hurry','librarian_correct','librarian_follow'].map(id=>[id,(id.startsWith('librarian_')?refreshedArt:asset)('characters/reactions/'+id+'.webp')])),
    detective:Object.fromEntries(['normal','focus','thinking'].map(pose=>[pose,asset('characters/arcade-detective-'+pose+'.webp')])),
    librarian:Object.fromEntries(['normal','explain','happy'].map(pose=>[pose,refreshedArt('characters/arcade-librarian-'+pose+'.webp')])),
    takeover:{
      detective:{cool:asset('characters/reactions/detective_cool.webp'),happy:asset('characters/reactions/detective_combo.webp')},
      librarian:{cool:refreshedArt('characters/reactions/librarian_cool.webp'),happy:refreshedArt('characters/reactions/librarian_happy.webp')},
    },
  },
  characters:{detective:{normal:asset('characters/detective-normal.webp'),focus:asset('characters/detective-focus.webp'),thinking:asset('characters/detective-thinking.webp')},librarian:{normal:refreshedArt('characters/librarian.webp')}},
  audio:{
    // Optional decoded one-shots, keyed by cue name. Paths are relative to assets/.
    effects:{},
    voices:{
      takeover_intro:voicePool('detective_quiz_takeover'),
      ...Object.fromEntries([2,4,6,8].map(n=>['takeover_combo_'+n,voicePool('librarian_takeover_combo'+n)])),
      takeover_perfect:voicePool('librarian_takeover_perfect'),
      takeover_end:voicePool('librarian_takeover_end'),
      timeout_call:voicePool('librarian_combo_finish'),
      gear_select_intro:voicePool('librarian_menu_gear_select'),
      music_select_intro:voicePool('librarian_menu_bgm_select'),
      round_ready:voiceAsset('librarian_menu_ready_en'),
      session_start:voiceAsset('librarian_menu_go_en'),
      correct:voicePool('detective_quiz_correct_02', 'detective_quiz_correct_01', 'detective_quiz_correct_04', 'detective_quiz_hard_correct', 'librarian_quiz_correct_en_01', 'librarian_quiz_correct_01', 'librarian_quiz_correct_02', 'librarian_quiz_correct_03', 'librarian_quiz_correct_04', 'librarian_quiz_correct_en_02'),
      incorrect:voicePool('detective_quiz_wrong_01', 'detective_quiz_wrong_02', 'detective_quiz_recover', 'librarian_quiz_wrong_02', 'librarian_quiz_wrong_01', 'librarian_pair_wrong_streak'),
      question_start:voicePool('librarian_quiz_next', 'librarian_quiz_next_en'),
      combo_milestone_5:voicePool('librarian_combo_combo_05', 'detective_combo_combo_05', 'librarian_combo_combo_03', 'detective_combo_combo_03'),
      combo_milestone_10:voicePool('detective_combo_combo_10', 'librarian_combo_combo_15', 'librarian_combo_combo_03', 'detective_combo_combo_15'),
      combo_milestone:voicePool('librarian_combo_combo_big', 'detective_combo_combo_20', 'librarian_combo_combo_15', 'detective_combo_combo_10'),
      level_up:voicePool('librarian_combo_level_up_en', 'detective_combo_level_up'),
      time_low:voicePool('librarian_pair_time_low', 'librarian_combo_time_10', 'detective_combo_final_spurt'),
    },
  },
};
