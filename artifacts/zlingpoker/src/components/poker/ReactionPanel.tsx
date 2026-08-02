import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSocket } from '@/context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { SmilePlus, Upload, X, Pencil, Check, BellOff, Bell, Search } from 'lucide-react';

const IMAGE_STORAGE_KEY = 'zling_custom_images';
const REACTIONS_MUTED_KEY = 'zling_reactions_muted';
const IMAGE_MAX_DIM = 200;

const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const SUITS: { sym: string; color: string }[] = [
  { sym: '♠', color: '#e2e8f0' },
  { sym: '♥', color: '#f87171' },
  { sym: '♦', color: '#fb923c' },
  { sym: '♣', color: '#86efac' },
];

const EMOJI_CATEGORIES = [
  {
    label: '😀 Faces',
    emojis: [
      '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','🫠','😉','😊','😇','🥰','😍','🤩','😘',
      '😗','😚','😙','🥲','😋','😛','😜','🤪','😝','🤑','🤗','🫡','🤭','🫢','🫣','🤫','🤔','🫤',
      '😐','😑','😶','🫥','😏','😒','🙄','😬','🤥','🫨','😌','😔','😪','🤤','😴','😷','🤒','🤕',
      '🤢','🤮','🤧','🥵','🥶','🥴','😵','😵‍💫','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕','😟',
      '🙁','☹️','😮','😯','😲','😳','🥺','🥹','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣',
      '😞','😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻',
      '👽','👾','🤖',
    ],
  },
  {
    label: '👋 Hands',
    emojis: [
      '👋','🤚','🖐️','✋','🖖','🫱','🫲','🫳','🫴','🫷','🫸','👌','🤌','🤏','✌️','🤞','🫰','🤟',
      '🤘','🤙','👈','👉','👆','🖕','👇','☝️','🫵','👍','👎','✊','👊','🤛','🤜','👏','🙌','🫶',
      '👐','🤲','🙏','✍️','💅','🤳','💪','🦾','🦿','🦵','🦶','👂','🦻','👃','🫀','🫁','🧠',
      '🦷','🦴','👀','👁️','👅','👄','🫦','💋',
    ],
  },
  {
    label: '👤 People',
    emojis: [
      '🧑','👶','🧒','👦','👧','🧔','👱','🧓','👴','👵','👮','🕵️','💂','🥷','👷','🤴','👸','🧙',
      '🧝','🧛','🧟','🧞','🧜','🧚','👼','🎅','🤶','🦸','🦹','🧏','💆','💇','🚶','🧍','🧎','🏃',
      '💃','🕺','🧖','🧗','🏇','⛷️','🏂','🏄','🚣','🧘','🛀','🛌','🧑‍🤝‍🧑','👫','👬','👭','💏','💑',
      '👨‍👩‍👦','👨‍👩‍👧','👪',
    ],
  },
  {
    label: '🎉 Hype',
    emojis: [
      '🎉','🎊','🥳','🎈','🎆','🎇','✨','🌟','⭐','💫','🌠','🔥','⚡','💥','💯','🏆','🥇','🥈',
      '🥉','🎖️','🏅','🎗️','🎀','👑','💎','💰','💵','💴','💶','💷','🤑','💸','💳','🪙','📈','🚀',
      '🛸','☄️','🌋','🌊','🌪️','🎯','🎲','🎰','🃏','♟️','🎮','🕹️','🎭','🎪','🎠','🎡','🎢',
    ],
  },
  {
    label: '🃏 Poker',
    emojis: [
      '🃏','🎰','🎲','♠️','♥️','♦️','♣️','💸','🎴','🀄','♟️','🎯','🃟','🪬','🤞','😈','🤑','💰',
      '💵','💶','💷','🏆','🥇','🪙','💳','📊','📉','📈','🤠','😎','😏','🫡','🥸',
    ],
  },
  {
    label: '❤️ Hearts',
    emojis: [
      '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','❤️‍🔥','❤️‍🩹','💔','💕','💞','💓','💗','💖','💘',
      '💝','💟','☮️','✝️','☪️','🕉️','☯️','🆘','♾️','💠','🔵','🔴','🟠','🟡','🟢','🟣','⚫','⚪',
    ],
  },
  {
    label: '🐾 Animals',
    emojis: [
      '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐻‍❄️','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉',
      '🙊','🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🪱','🐛','🦋','🐌',
      '🐞','🐜','🪲','🦟','🦗','🕷️','🦂','🐢','🐍','🦎','🦖','🦕','🐙','🦑','🦐','🦞','🦀','🐡',
      '🐠','🐟','🐬','🐳','🐋','🦈','🐊','🐅','🐆','🦓','🦍','🦧','🦣','🐘','🦛','🦏','🐪','🐫',
      '🦒','🦘','🦬','🐃','🐂','🐄','🐎','🐖','🐏','🐑','🦙','🐐','🦌','🐕','🐩','🦮','🐕‍🦺','🐈',
      '🐈‍⬛','🐓','🦃','🦤','🦚','🦜','🦢','🦩','🕊️','🐇','🦝','🦨','🦡','🦫','🦦','🦥','🐁','🐀',
      '🐿️','🦔','🐾','🐉','🐲','🌵','🎄','🌲','🌳','🌴',
    ],
  },
  {
    label: '🌿 Nature',
    emojis: [
      '🌸','🌺','🌻','🌹','🥀','🌷','🌱','🪴','🌿','☘️','🍀','🎍','🎋','🍃','🍂','🍁','🍄','🐚',
      '🪸','🌾','💐','🌞','🌝','🌛','🌜','🌚','🌕','🌖','🌗','🌘','🌑','🌒','🌓','🌔','🌙','🌟',
      '⭐','🌠','🌌','⛅','🌤️','🌥️','🌦️','🌧️','⛈️','🌩️','🌨️','❄️','☃️','⛄','🌬️','💨','💧','💦',
      '🌊','🌈','☀️','🌡️','⚡','🔥','🌪️','🌫️','🌋','🏔️','⛰️','🗻','🏕️','🏖️','🏜️','🏝️','🌍',
      '🌎','🌏','🪐','💫','☄️',,
    ],
  },
  {
    label: '🍕 Food',
    emojis: [
      '🍕','🍔','🌭','🍟','🌮','🌯','🫔','🥙','🧆','🥚','🍳','🥘','🫕','🥗','🥫','🍝','🍜','🍲',
      '🍛','🍣','🍱','🥟','🦪','🍤','🍙','🍚','🍘','🍥','🥮','🍢','🧁','🍰','🎂','🍮','🍭','🍬',
      '🍫','🍿','🍩','🍪','🌰','🥜','🍯','🧂','🥐','🥖','🍞','🥨','🥯','🧀','🥩','🥓','🍗',
      '🍖','🌽','🥕','🧅','🥔','🍠','🥑','🍆','🥦','🥬','🥒','🌶️','🫑','🧄','🍅','🫒','🫚',
      '🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍋','🍊','🍌','🍉','🍎','🍏','🍐',
      '🍺','🍻','🥂','🍷','🥃','🍸','🍹','🧉','🍾','🧊','☕','🍵','🧃','🥤','🧋','🍶',
    ],
  },
  {
    label: '🚗 Travel',
    emojis: [
      '🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🛻','🚚','🚛','🚜','🏍️','🛵','🚲','🛴',
      '🛺','🚨','🚔','🚍','🚘','🚖','🚡','🚠','🚟','🚃','🚋','🚞','🚝','🚄','🚅','🚈','🚂','🚆',
      '🚇','🚊','🚉','✈️','🛫','🛬','💺','🛩️','🛸','🚀','🛶','⛵','🚤','🛥️','🛳️','⛴️','🚢','⚓',
      '🪝','⛽','🚧','🗺️','🧭','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏗️','🏘️','🏚️','🏠','🏡','🏢','🏣',
      '🏤','🏥','🏦','🏨','🏩','🏪','🏫','🏬','🏭','🏯','🏰','💒','🗼','🗽','⛪','🕌','🛕','🕍',
      '⛩️','🗾','🎌','🌁','🌃','🏙️','🌄','🌅','🌆','🌇','🌉','🎠','🎡','🎢','🎪',
    ],
  },
  {
    label: '⚽ Sports',
    emojis: [
      '⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🥍','🏑','🏏','🪃',
      '🥅','⛳','🪁','🎣','🤿','🎽','🎿','🛷','🥌','🎯','🏹','🥊','🥋','🎖️','🏆','🥇','🥈',
      '🥉','🎗️','🎟️','🎫','🎪','🤸','⛷️','🏂','🪂','🏋️','🤼','🤺','🤾','⛹️','🏌️','🏇','🧘','🏄',
      '🏊','🚴',,'🏅',,'🪄','🎩','🎭','🎬','🎤','🎧','🎼','🎹','🥁','🪘',
    ],
  },
  {
    label: '🎵 Music',
    emojis: [
      '🎵','🎶','🎼','🎹','🪗','🥁','🪘','🎷','🎺','🎸','🪕','🎻','🪈','🎤','🎧','📻','🎙️','🎚️',
      '🎛️','📣','📢','🔔','🔕',,,,,,,
      '🎭','🎬','🎥','📽️','🎞️','📺','📷','📸','📹','🎮','🕹️','👾','🤖','🎠','🎡','🎢','🎪','🎨',
    ],
  },
  {
    label: '💡 Objects',
    emojis: [
      '💡','🔦','🕯️','🪔','💻','🖥️','🖨️','⌨️','🖱️','💾','💿','📀','📱','📲','📞','☎️','📟','📠',
      '📺','📻','🧭','⏱️','⏰','⌚','⏳','📡','🔋','🔌',,,'🧯','💰','💴','💵',
      '💶','💷','💸','💳','🪙','💹','📊','📈','📉','🗒️','📋','📌','📍','🗓️','📅','📆','🗑️','📂',
      '📁','🗂️','🗃️','📦','📫','📬','📮','🗳️','✏️','🖊️','🖋️','🖌️','🖍️','📝','🔍','🔎','🔏','🔐',
      '🔒','🔓','🔑','🗝️','🔨','🪓','⛏️','⚒️','🛠️','🗡️','⚔️','🛡️','🔧','🔩','⚙️','🗜️','⚖️',
      '🦯','🔗','⛓️','🪝','🧲','🪜','🧰','🪤','🪣','🧴','🧷','🧹','🧺','🧻','🚽','🚿','🛁','🧼',
    ],
  },
  {
    label: '🔣 Symbols',
    emojis: [
      '❗','❕','❓','❔','‼️','⁉️','🔅','🔆','⚠️','🚫','⛔','🔞','📵','🚭','🚯','🚱','🚳','🔇',
      '📳','📴','🔃','🔄','🔙','🔚','🔛','🔜','🔝','🆗','🆕','🆙','🆒','🆓','🔱','🏁','🚩','🎌',
      '🏴','🏳️','🔰','♻️','✅','🆘','⭕','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🟤','🔺','🔻',
      '🔷','🔶','🔹','🔸','▪️','▫️','◾','◽','◼️','◻️','♈','♉','♊','♋','♌','♍','♎','♏','♐','♑',
      '♒','♓','⛎','🔯','🧿','🪬','☯️','✡️','☮️','🛐','⚜️','🏵️','💠','🔘','🔲','🔳','⬛','⬜',
    ],
  },
  {
    label: '💀 Dark',
    emojis: [
      '💀','☠️','👻','🤡','😈','👿','🥴','😵','😵‍💫','🤮','💩','🗿','🪨','🌑','🖤','🖕','🤬','😡',
      '😠','😤','🤦','🤷','🙄','😒','😑','😐','😶','😶‍🌫️','🌫️','🌧️','⛈️','🌩️','❄️','🦴','🩸',
      '🪦','⚰️','⚱️','💔','🥀','🌪️','🌋','☄️','💣','🧨','💥','🔫','🗡️','⚔️','🛡️','⛓️','🔒',
      '😰','😨','😱','😳','🫨','🤯','😖','😫','😩','😞','😔','😟','🙁','☹️','😢','😭','😓','😥',
    ],
  },
  { label: '🂠 Cards', emojis: [] },
  { label: '📸 Images', emojis: [] },
];

const CARDS_IDX = EMOJI_CATEGORIES.length - 2;
const IMAGES_IDX = EMOJI_CATEGORIES.length - 1;

// Keyword map for search — emoji → search terms
const EMOJI_KEYWORDS: Record<string, string[]> = {
  // Faces
  '😀':['happy','grin','smile'],'😃':['happy','smile','open'],'😄':['happy','laugh','smile'],'😁':['grin','happy'],
  '😆':['laugh','funny','happy'],'😅':['sweat','nervous','phew'],'🤣':['rofl','laugh','funny'],'😂':['joy','laugh','cry','funny'],
  '🙂':['smile','slight'],'🙃':['upside','sarcastic','silly'],'🫠':['melt','nervous'],'😉':['wink'],
  '😊':['smile','blush','happy'],'😇':['angel','innocent','halo'],'🥰':['love','hearts','adore'],'😍':['heart eyes','love'],
  '🤩':['star','starstruck','wow','excited'],'😘':['kiss','love','blow'],'😗':['kiss'],'😚':['kiss','closed eyes'],
  '😙':['kiss','smile'],'🥲':['smile','tear','bittersweet'],'😋':['yum','tasty','tongue'],'😛':['tongue','playful'],
  '😜':['wink','tongue','playful'],'🤪':['crazy','zany','wild'],'😝':['squint','tongue'],'🤑':['money','rich','greedy'],
  '🤗':['hug','happy','friendly'],'🫡':['salute','respect'],'🤭':['oops','giggle','secret'],'🫢':['shocked','secret'],
  '🫣':['peek','shy'],'🤫':['shh','quiet','secret'],'🤔':['think','hmm','ponder'],'🫤':['meh','neutral'],
  '😐':['neutral','blank','expressionless'],'😑':['blank','expressionless','deadpan'],'😶':['silent','no mouth'],
  '🫥':['invisible','blank'],'😏':['smirk','sly','smug'],'😒':['unimpressed','meh','boring'],'🙄':['eye roll','whatever'],
  '😬':['grimace','awkward','cringe'],'🤥':['lie','pinocchio'],'🫨':['shaking'],'😌':['relieved','peaceful'],
  '😔':['sad','pensive'],'😪':['sleepy','tired'],'🤤':['drool','yum'],'😴':['sleep','zzz'],
  '😷':['sick','mask','covid'],'🤒':['sick','fever','temperature'],'🤕':['hurt','bandage','injury'],
  '🤢':['nausea','sick','gross'],'🤮':['vomit','sick','gross'],'🤧':['sneeze','sick','cold'],
  '🥵':['hot','sweating','fire'],'🥶':['cold','freeze','blue'],'🥴':['woozy','drunk','dizzy'],
  '🤠':['cowboy','yeehaw','western'],'🥳':['party','celebrate','birthday'],'🥸':['disguise','glasses','nerdy'],
  '😎':['cool','sunglasses','chill'],'🤓':['nerd','glasses','smart'],'🧐':['monocle','fancy','curious'],
  '😕':['confused','uncertain'],'😟':['worried','concerned'],'🙁':['frown','sad'],
  '☹️':['sad','unhappy','frown'],'😮':['surprise','open mouth'],'😯':['surprise','hushed'],
  '😲':['shock','astonish'],'😳':['flushed','embarrass','shock'],'🥺':['pleading','puppy','eyes'],
  '🥹':['hold tears','emotional','grateful'],'😦':['frown','open mouth'],'😧':['anguish'],
  '😨':['fear','scared','anxious'],'😰':['nervous','sweat','anxious'],'😥':['sad','relieved'],
  '😖':['confounded'],'😣':['persevere'],'😞':['disappointed','sad'],'😓':['downcast','sweat'],
  '😩':['weary','tired'],'😫':['tired','exhausted'],'🥱':['yawn','bored','tired'],
  '😤':['steam','angry','huff'],'😡':['angry','mad','rage'],'😠':['angry','mad'],
  '💀':['skull','dead','death','bones','rip'],'☠️':['skull crossbones','death','poison'],
  '💩':['poop','shit','crap','funny'],'🤡':['clown','joker','creepy'],'👹':['ogre','monster','demon'],
  '👺':['goblin','demon','red'],'👻':['ghost','spooky','halloween'],'👽':['alien','extraterrestrial'],
  '👾':['alien','game','space invader'],'🤖':['robot','ai','bot'],
  // Hands
  '👋':['wave','hello','bye','hi'],'🤚':['hand','stop','raised'],'🖐️':['hand','five','spread'],
  '✋':['hand','stop','high five'],'🖖':['vulcan','spock','live long'],'🫱':['hand','right'],
  '🫲':['hand','left'],'🫳':['drop','hand down'],'🫴':['palm','offer'],'🫷':['push left'],
  '🫸':['push right'],'👌':['ok','perfect','okay'],'🤌':['italian','chef','perfect'],
  '🤏':['small','pinch','tiny'],'✌️':['peace','victory','two'],'🤞':['fingers crossed','luck','hope'],
  '🫰':['snap','fingers'],'🤟':['love you','ily'],'🤘':['rock','horns','metal'],
  '🤙':['call','hang loose','shaka'],'👈':['point left','this way'],'👉':['point right'],
  '👆':['point up'],'🖕':['middle finger','rude'],'👇':['point down'],'☝️':['point up','one'],
  '🫵':['point you','blame'],'👍':['thumbs up','good','yes','like'],'👎':['thumbs down','bad','no','dislike'],
  '✊':['fist','power'],'👊':['punch','fist'],'🤛':['fist left'],'🤜':['fist right'],
  '👏':['clap','applause','bravo'],'🙌':['raise','praise','celebration'],'🫶':['heart hands','love'],
  '👐':['open hands'],'🤲':['cup hands','pray'],'🙏':['pray','thanks','namaste'],
  '✍️':['write','pen'],'💅':['nails','fancy','sassy'],'🤳':['selfie'],'💪':['muscle','strong','flex'],
  '🦾':['robot arm','prosthetic'],'👀':['eyes','look','watch'],'👁️':['eye'],'👅':['tongue'],
  '👄':['lips','mouth'],'💋':['kiss mark','lips'],
  // People
  '👶':['baby','infant'],'🧒':['child'],'👦':['boy'],'👧':['girl'],
  '🧔':['beard','man'],'👱':['blond'],'🧓':['elder'],'👴':['old man'],
  '👵':['old woman','grandma'],'👮':['police','cop','officer'],'🕵️':['detective','spy'],
  '💂':['guard','palace'],'🥷':['ninja'],'👷':['construction','worker'],
  '🤴':['prince'],'👸':['princess'],'🧙':['wizard','witch','magic'],
  '🧝':['elf'],'🧛':['vampire','dracula'],'🧟':['zombie','undead'],
  '🧞':['genie'],'🧜':['mermaid','merman'],'🧚':['fairy'],'👼':['angel','baby'],
  '🎅':['santa','christmas'],'🤶':['mrs claus','christmas'],'🦸':['superhero'],
  '🦹':['villain','supervillain'],'💆':['massage','relax'],'💇':['haircut'],
  '🚶':['walk'],'🏃':['run','sprint'],'💃':['dance','salsa'],'🕺':['dance','disco'],
  '🧘':['yoga','meditate','zen'],'🛀':['bath'],'💏':['kiss couple'],'💑':['couple love'],
  // Hype
  '🎉':['party','celebrate','confetti','tada'],'🎊':['celebration','festive','confetti'],
  '🎈':['balloon'],'🎆':['fireworks'],'🎇':['sparkler'],'✨':['sparkle','glitter','magic'],
  '🌟':['star','glow','shine'],'⭐':['star'],'💫':['dizzy','star','spinning'],
  '🌠':['shooting star'],'🔥':['fire','hot','flame','lit'],'⚡':['lightning','electric','bolt','zap'],
  '💥':['explosion','boom','blast'],'💯':['100','perfect','real'],'🏆':['trophy','win','champion'],
  '🥇':['gold','first','winner'],'🥈':['silver','second'],'🥉':['bronze','third'],
  '💎':['diamond','gem','bling'],'💰':['money bag','rich'],'💵':['dollar','cash'],
  '🤑':['money mouth','greedy'],'💸':['flying money','spend','lose'],
  '🚀':['rocket','launch','moon','fast'],'🛸':['ufo','alien'],'☄️':['comet','meteor'],
  // Poker
  '🃏':['joker','wild card'],'🎰':['slot','casino','gamble'],'🎲':['dice','roll','random','lucky'],
  '♠️':['spade','suit'],'♥️':['heart suit'],'♦️':['diamond suit'],'♣️':['club suit'],
  '🎴':['flower card'],'🀄':['mahjong'],'♟️':['chess','strategy'],
  // Hearts
  '❤️':['heart','love','red'],'🧡':['orange heart'],'💛':['yellow heart'],'💚':['green heart'],
  '💙':['blue heart'],'💜':['purple heart'],'🖤':['black heart','dark'],'🤍':['white heart'],
  '🤎':['brown heart'],'❤️‍🔥':['heart fire','passion'],'❤️‍🩹':['healing heart'],
  '💔':['broken heart','heartbreak'],'💕':['two hearts'],'💞':['revolving hearts'],
  '💓':['beating heart'],'💗':['growing heart'],'💖':['sparkling heart'],
  '💘':['heart arrow','cupid'],'💝':['heart ribbon','gift'],
  // Animals
  '🐶':['dog','puppy'],'🐱':['cat','kitten'],'🐭':['mouse','rat'],'🐹':['hamster'],
  '🐰':['rabbit','bunny'],'🦊':['fox'],'🐻':['bear'],'🐼':['panda'],
  '🐻‍❄️':['polar bear'],'🐨':['koala'],'🐯':['tiger'],'🦁':['lion','roar'],
  '🐮':['cow','moo'],'🐷':['pig','oink'],'🐸':['frog','kermit'],'🐵':['monkey','ape'],
  '🙈':['see no evil','monkey'],'🙉':['hear no evil','monkey'],'🙊':['speak no evil','monkey'],
  '🐔':['chicken','cluck'],'🐧':['penguin'],'🐦':['bird'],'🐤':['chick','baby bird'],
  '🦆':['duck','quack'],'🦅':['eagle'],'🦉':['owl','wise'],'🦇':['bat'],
  '🐺':['wolf','howl'],'🐗':['boar','wild pig'],'🐴':['horse'],'🦄':['unicorn','magical'],
  '🐝':['bee','honey'],'🦋':['butterfly'],'🐌':['snail','slow'],'🐞':['ladybug'],
  '🐜':['ant'],'🕷️':['spider'],'🦂':['scorpion'],'🐢':['turtle','slow'],
  '🐍':['snake'],'🦎':['lizard'],'🦖':['t-rex','dinosaur'],'🦕':['brachiosaurus','dinosaur'],
  '🐙':['octopus'],'🦑':['squid'],'🦐':['shrimp'],'🦞':['lobster'],
  '🦀':['crab'],'🐡':['blowfish'],'🐠':['clownfish','nemo'],'🐟':['fish'],
  '🐬':['dolphin'],'🐳':['whale'],'🐋':['whale big'],'🦈':['shark','danger'],
  '🐊':['crocodile','alligator'],'🐅':['tiger','stripes'],'🐆':['leopard','spots'],
  '🦓':['zebra'],'🦍':['gorilla','ape'],'🦧':['orangutan'],'🦣':['mammoth'],
  '🐘':['elephant'],'🦛':['hippo'],'🦏':['rhino'],'🐪':['camel','hump'],
  '🦒':['giraffe','tall'],'🦘':['kangaroo'],'🦬':['bison','buffalo'],
  '🐎':['horse','racing'],'🐖':['pig'],'🐏':['ram','sheep'],'🐑':['sheep','lamb'],
  '🦙':['llama'],'🐐':['goat'],'🦌':['deer'],'🐕':['dog'],'🐩':['poodle'],
  '🐈':['cat'],'🐈‍⬛':['black cat'],'🐓':['rooster'],'🦃':['turkey'],
  '🦚':['peacock'],'🦜':['parrot'],'🦢':['swan'],'🦩':['flamingo'],
  '🕊️':['dove','peace'],'🐇':['rabbit'],'🦝':['raccoon','trash panda'],
  '🦨':['skunk'],'🦡':['badger'],'🦫':['beaver'],'🦦':['otter'],
  '🦥':['sloth','slow'],'🐁':['mouse'],'🐀':['rat'],'🐿️':['chipmunk'],
  '🦔':['hedgehog'],'🐾':['paw','footprint'],'🐉':['dragon','fire'],'🐲':['dragon'],
  // Nature
  '🌸':['cherry blossom','flower','pink'],'🌺':['hibiscus','flower'],'🌻':['sunflower'],
  '🌹':['rose','flower'],'🥀':['wilted rose','dead flower','sad'],'🌷':['tulip'],
  '🌱':['seedling','grow'],'🪴':['potted plant'],'🌿':['herb','leaf'],'☘️':['shamrock','irish','lucky'],
  '🍀':['clover','lucky'],'🍃':['leaves'],'🍂':['fallen leaf','autumn'],'🍁':['maple','autumn'],
  '🍄':['mushroom'],'🐚':['shell'],'🌾':['wheat','grain'],'💐':['bouquet','flowers'],
  '☀️':['sun','sunny'],'🌤️':['sun cloud'],'🌧️':['rain','cloud'],'⛈️':['storm','thunder'],
  '❄️':['snow','ice','cold'],'☃️':['snowman'],'🌈':['rainbow'],'💨':['wind'],
  '💧':['drop','water'],'🌊':['wave','ocean'],'🌍':['earth','globe','world'],
  '🌎':['america','globe'],'🌏':['asia','globe'],'🪐':['planet','saturn'],
  '🌙':['moon','night','crescent'],'🌟':['star','shine'],'☄️':['comet','meteor'],
  '🌋':['volcano'],'🏔️':['mountain','snow'],'🏖️':['beach','sand'],
  '🏜️':['desert'],'🏝️':['island','tropical'],
  // Food
  '🍕':['pizza'],'🍔':['burger','hamburger'],'🌭':['hot dog','hotdog'],'🍟':['fries','chips'],
  '🌮':['taco'],'🌯':['wrap','burrito'],'🥙':['flatbread','wrap'],'🥚':['egg'],
  '🍳':['fry','cook','breakfast'],'🥘':['stew','pot'],'🥗':['salad','healthy'],
  '🍝':['pasta','spaghetti'],'🍜':['noodles','ramen'],'🍲':['stew','pot'],
  '🍛':['curry'],'🍣':['sushi'],'🍱':['bento','box'],'🥟':['dumpling'],
  '🍙':['rice ball'],'🍚':['rice'],'🧁':['cupcake'],'🍰':['cake','slice'],
  '🎂':['birthday cake'],'🍭':['lollipop','candy'],'🍬':['candy'],'🍫':['chocolate'],
  '🍿':['popcorn','movie'],'🍩':['donut'],'🍪':['cookie'],'🍯':['honey'],
  '🥐':['croissant'],'🥖':['baguette','bread'],'🍞':['bread'],'🧀':['cheese'],
  '🥩':['meat','steak'],'🥓':['bacon'],'🍗':['chicken drumstick'],'🍖':['meat bone'],
  '🌽':['corn'],'🥕':['carrot'],'🍅':['tomato'],'🥑':['avocado'],
  '🍇':['grapes'],'🍓':['strawberry'],'🫐':['blueberry'],'🍒':['cherry'],
  '🍑':['peach'],'🥭':['mango'],'🍍':['pineapple'],'🥥':['coconut'],
  '🍋':['lemon'],'🍊':['orange'],'🍌':['banana'],'🍉':['watermelon'],
  '🍎':['apple','red'],'🍏':['apple','green'],'🍐':['pear'],
  '🍺':['beer','drink'],'🍻':['cheers','beer'],'🥂':['champagne','toast','celebrate'],
  '🍷':['wine','red'],'🥃':['whiskey','spirits'],'🍸':['cocktail','martini'],
  '🍹':['tropical drink'],'☕':['coffee','cafe'],'🍵':['tea'],'🧋':['boba','bubble tea'],
  '🧊':['ice','cold','cube'],
  // Travel
  '🚗':['car','drive','vehicle'],'🚕':['taxi','cab'],'🚙':['suv','car'],
  '🚌':['bus'],'🏎️':['racing','formula','speed'],'🚓':['police car'],
  '🚑':['ambulance','emergency'],'🚒':['fire truck'],'🚲':['bicycle','bike'],
  '🛵':['moped','scooter'],'🏍️':['motorcycle'],'🛴':['scooter'],
  '✈️':['airplane','fly','travel','plane'],'🛫':['takeoff'],'🛬':['landing'],
  '💺':['seat','airplane'],'🚀':['rocket','space'],'🛸':['ufo','flying saucer'],
  '🛶':['canoe'],'⛵':['sailboat'],'🚤':['boat','speedboat'],
  '🚢':['ship','cruise'],'⚓':['anchor','navy'],
  '🏔️':['mountain','peak'],'🌋':['volcano'],'🏕️':['camping','tent'],
  '🏖️':['beach'],'🏜️':['desert'],'🏝️':['island'],'🗺️':['map'],
  '🏠':['house','home'],'🏢':['office','building'],'🏥':['hospital'],
  '🏦':['bank'],'🏨':['hotel'],'🏪':['store','shop'],'🏫':['school'],
  '🏰':['castle'],'🗼':['tower','eiffel'],'🗽':['liberty','statue'],
  '🌃':['night city'],'🏙️':['city','skyline'],'🌉':['bridge'],
  // Sports
  '⚽':['soccer','football'],'🏀':['basketball'],'🏈':['american football'],
  '⚾':['baseball'],'🎾':['tennis'],'🏐':['volleyball'],'🏉':['rugby'],
  '🥏':['frisbee'],'🎱':['pool','billiards'],'🏓':['ping pong','table tennis'],
  '🏸':['badminton'],'🥊':['boxing','gloves'],'🥋':['martial arts','karate'],
  '⛳':['golf'],'🎣':['fishing'],'🤿':['dive','scuba'],'🎽':['jersey','running'],
  '🎿':['ski'],'🏆':['trophy','win'],'🥇':['gold','first'],'🏅':['medal'],
  '🤸':['gymnastics','cartwheel'],'⛷️':['skiing'],'🏂':['snowboard'],
  '🏋️':['weightlifting','gym'],'🤼':['wrestling'],'🧘':['yoga','meditate'],
  '🏄':['surf'],'🏊':['swim'],'🚴':['cycling','bike'],
  // Music
  '🎵':['music','note'],'🎶':['music','notes'],'🎼':['score','sheet music'],
  '🎹':['piano','keys'],'🥁':['drums'],'🪘':['drum'],'🎷':['saxophone','sax'],
  '🎺':['trumpet'],'🎸':['guitar','rock'],'🎻':['violin'],'🎤':['microphone','sing'],
  '🎧':['headphones','listen'],'📻':['radio'],'🎙️':['studio','mic'],
  '🎭':['theater','drama'],'🎬':['movie','film','action'],'🎥':['camera','film'],
  '📺':['tv','television'],'📷':['camera','photo'],'📸':['camera','selfie'],
  '🎮':['video game','controller'],'🕹️':['joystick','game'],'🎨':['art','paint','palette'],
  // Objects
  '💡':['idea','light','bulb'],'🔦':['flashlight','torch'],'🕯️':['candle'],
  '💻':['laptop','computer'],'🖥️':['desktop','monitor'],'📱':['phone','mobile'],
  '📞':['telephone','call'],'⌚':['watch','time'],'⏰':['alarm','time'],
  '⏳':['hourglass','time','wait'],'📡':['satellite','antenna'],'🔋':['battery'],
  '🔌':['plug','power'],'💰':['money bag'],'💳':['credit card'],
  '🪙':['coin'],'💹':['chart','stocks'],'📊':['bar chart'],'📈':['trending up'],
  '📉':['trending down'],'📝':['memo','note','write'],'🔍':['search','magnify'],
  '🔑':['key'],'🔨':['hammer'],'⚙️':['gear','settings'],'🔧':['wrench','tool'],
  '🔩':['bolt','screw'],'⚖️':['scales','justice'],'🔗':['link','chain'],
  '🧲':['magnet'],'🔒':['lock','secure'],'🔓':['unlock'],'📦':['box','package'],
  '📫':['mailbox'],'🗑️':['trash','delete'],'🎩':['top hat','magic'],
  // Symbols
  '❗':['exclamation','important'],'❓':['question'],'⚠️':['warning','caution'],
  '🚫':['forbidden','banned','no'],'⛔':['no entry','stop'],'✅':['check','done','yes'],
  '🆘':['sos','help','emergency'],'⭕':['circle','correct'],'♻️':['recycle','green'],
  '🔴':['red circle'],'🟠':['orange circle'],'🟡':['yellow circle'],
  '🟢':['green circle'],'🔵':['blue circle'],'🟣':['purple circle'],
  '⚫':['black circle'],'⚪':['white circle'],'💠':['diamond blue'],
  '🔰':['beginner','japan'],'🔱':['trident'],'🏁':['checkered flag','finish'],
  '🚩':['red flag'],'🏴':['black flag'],'🏳️':['white flag'],
  // Dark
  '☠️':['skull crossbones','death'],'👻':['ghost','spooky'],'🤡':['clown','joker'],
  '😈':['devil','evil'],'👿':['angry devil'],'🥴':['woozy','drunk'],
  '😵':['dead','ko','dizzy'],'🤮':['vomit','sick'],'💩':['poop','crap'],
  '🗿':['moai','stone','bruh','based'],'🪨':['rock','stone'],
  '🌑':['dark moon','new moon'],'🖤':['black heart'],'🖕':['middle finger','rude'],
  '🤬':['swear','cursing','angry'],'💀':['skull','death','rip'],
  '🩸':['blood','drop','red'],'🪦':['gravestone','rip','grave'],'⚰️':['coffin','death'],
  '⚱️':['urn','ashes'],'💔':['broken heart'],'🥀':['dead flower','wilted'],
  '💣':['bomb','explosion'],'🧨':['firecracker','explosion'],'💥':['boom','blast'],
  '🔫':['gun','pistol'],'🗡️':['dagger','knife'],'⚔️':['swords','battle'],
  '😰':['anxious','nervous','sweat'],'😨':['scared','fear'],'😱':['scream','horror'],
  '😳':['flushed','shock'],'😖':['confounded'],'😫':['tired','exhausted'],
  '😢':['cry','tear','sad'],'😭':['sob','cry'],
};

// All searchable emojis flattened and deduplicated (emojis can appear in multiple categories)
const ALL_SEARCHABLE_EMOJIS = [...new Set(EMOJI_CATEGORIES.slice(0, CARDS_IDX).flatMap(c => c.emojis))];

function searchEmojis(query: string): string[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return ALL_SEARCHABLE_EMOJIS.filter(emoji => {
    const keywords = EMOJI_KEYWORDS[emoji] ?? [];
    return keywords.some(k => k.includes(q));
  });
}

interface CustomImage {
  id: string;
  name: string;
  data: string;
}

function loadCustomImages(): CustomImage[] {
  try {
    const raw = localStorage.getItem(IMAGE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomImage[]) : [];
  } catch { return []; }
}

function saveCustomImages(images: CustomImage[]) {
  try { localStorage.setItem(IMAGE_STORAGE_KEY, JSON.stringify(images)); } catch {}
}

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        while (w > IMAGE_MAX_DIM || h > IMAGE_MAX_DIM) {
          w = Math.max(1, Math.floor(w / 2));
          h = Math.max(1, Math.floor(h / 2));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('canvas')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('load'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

export function ReactionPanel({ disabled = false }: { disabled?: boolean }) {
  const { socket } = useSocket();
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const imgFileRef = useRef<HTMLInputElement>(null);

  // Anti-spam: exponential backoff (mirrors server logic)
  const spamNextAt   = useRef(0);
  const spamCooldown = useRef(500);
  const [spamBlocked, setSpamBlocked] = useState(false);
  const spamBlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [locallyMuted, setLocallyMuted] = useState(() => {
    try { return localStorage.getItem(REACTIONS_MUTED_KEY) === 'true'; } catch { return false; }
  });
  const toggleLocalMute = () => setLocallyMuted(v => {
    const next = !v;
    try { localStorage.setItem(REACTIONS_MUTED_KEY, String(next)); } catch {}
    return next;
  });

  const [customImages, setCustomImages] = useState<CustomImage[]>(loadCustomImages);
  const [imgUploading, setImgUploading] = useState(false);
  const [imgError, setImgError] = useState('');
  const [editImgId, setEditImgId] = useState<string | null>(null);
  const [editImgName, setEditImgName] = useState('');

  useEffect(() => { saveCustomImages(customImages); }, [customImages]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    } else {
      setSearchQuery('');
      setEditImgId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const spamGuard = useCallback((): boolean => {
    const now = Date.now();
    if (now < spamNextAt.current) {
      spamCooldown.current = Math.min(spamCooldown.current + 750, 8000);
      spamNextAt.current = Math.max(spamNextAt.current, now + spamCooldown.current);
      setSpamBlocked(true);
      if (spamBlockTimer.current) clearTimeout(spamBlockTimer.current);
      spamBlockTimer.current = setTimeout(() => setSpamBlocked(false), 800);
      return false;
    }
    if (now > spamNextAt.current + 10000) spamCooldown.current = 500;
    spamNextAt.current = now + spamCooldown.current;
    return true;
  }, []);

  const sendReaction = useCallback((emoji: string) => {
    if (!socket || locallyMuted) return;
    if (!spamGuard()) return;
    socket.emit('send-reaction', { emoji });
  }, [socket, locallyMuted, spamGuard]);

  const sendImageReaction = useCallback((imageData: string) => {
    if (!socket || locallyMuted) return;
    if (!spamGuard()) return;
    socket.emit('send-reaction', { emoji: '🖼️', imageData });
  }, [socket, locallyMuted, spamGuard]);

  function handleImgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setImgError('');
    setImgUploading(true);
    resizeImageFile(file)
      .then(data => {
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
        const id = Math.random().toString(36).slice(2);
        setCustomImages(prev => [...prev, { id, name, data }]);
        setImgUploading(false);
      })
      .catch(() => { setImgError('Could not process image'); setImgUploading(false); });
  }

  function removeImg(id: string) {
    setCustomImages(prev => prev.filter(i => i.id !== id));
    if (editImgId === id) setEditImgId(null);
  }

  function saveImgName(id: string) {
    const name = editImgName.trim().slice(0, 24) || 'Image';
    setCustomImages(prev => prev.map(i => i.id === id ? { ...i, name } : i));
    setEditImgId(null);
  }

  const isSearching = searchQuery.trim().length > 0;
  const searchResults = isSearching ? searchEmojis(searchQuery) : [];

  if (disabled) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => { setOpen(v => !v); setImgError(''); }}
        className="w-8 h-8 flex items-center justify-center rounded-lg border transition-all"
        style={
          spamBlocked
            ? { background: 'rgba(251,146,60,0.2)', borderColor: 'rgba(251,146,60,0.5)', color: '#fb923c' }
            : locallyMuted
            ? { background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.2)' }
            : open
            ? { background: 'rgba(0,212,255,0.15)', borderColor: 'rgba(0,212,255,0.4)', color: '#00d4ff' }
            : { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
        }
        title={spamBlocked ? 'Slow down…' : locallyMuted ? 'Reactions muted' : 'Reactions'}
      >
        <SmilePlus className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-10 right-0 z-50 rounded-xl border shadow-2xl overflow-hidden"
            style={{
              width: 300,
              background: 'var(--ui-panel-modal)',
              borderColor: 'var(--ui-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {/* Search bar */}
            <div className="px-2 pt-2 pb-1.5">
              <div className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 border transition-colors"
                style={{ background: 'rgba(255,255,255,0.05)', borderColor: isSearching ? 'rgba(0,212,255,0.4)' : 'rgba(255,255,255,0.1)' }}>
                <Search className="w-3 h-3 shrink-0" style={{ color: isSearching ? '#00d4ff' : 'rgba(255,255,255,0.3)' }} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Escape') { if (searchQuery) setSearchQuery(''); else setOpen(false); } }}
                  placeholder="Search emojis…"
                  className="flex-1 bg-transparent outline-none text-[11px] text-white placeholder:text-white/25 min-w-0"
                />
                {isSearching && (
                  <button onClick={() => setSearchQuery('')} className="shrink-0 text-white/30 hover:text-white/60 transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Search results */}
            {isSearching ? (
              <div className="px-2 pb-2">
                {searchResults.length > 0 ? (
                  <div className="grid grid-cols-9 gap-0.5" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {searchResults.map(emoji => (
                      <button
                        key={emoji}
                        onClick={() => { sendReaction(emoji); setOpen(false); }}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[18px] transition-all hover:bg-white/10 hover:scale-125 active:scale-100"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="py-5 text-center text-[11px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
                    No emojis found for "{searchQuery}"
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Category tabs */}
                <div className="flex gap-0.5 px-1.5 pb-1.5 border-b overflow-x-auto scrollbar-none" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                  {EMOJI_CATEGORIES.map((cat, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveCategory(i)}
                      className="shrink-0 text-[13px] px-1.5 py-1 rounded-lg transition-colors"
                      style={
                        activeCategory === i
                          ? { background: 'rgba(0,212,255,0.18)', color: '#00d4ff' }
                          : { color: 'rgba(255,255,255,0.4)', background: 'transparent' }
                      }
                      title={cat.label.split(' ').slice(1).join(' ')}
                    >
                      {cat.label.split(' ')[0]}
                    </button>
                  ))}
                </div>

                {/* Emoji grid */}
                {activeCategory < CARDS_IDX && (
                  <div className="p-2 grid grid-cols-9 gap-0.5" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {EMOJI_CATEGORIES[activeCategory].emojis.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => sendReaction(emoji)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[18px] transition-all hover:bg-white/10 hover:scale-125 active:scale-100"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {/* Cards grid */}
                {activeCategory === CARDS_IDX && (
                  <div className="p-2" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {SUITS.map(({ sym, color }) => (
                      <div key={sym} className="flex flex-wrap gap-[3px] mb-1.5">
                        {RANKS.map(r => {
                          const label = `${r}${sym}`;
                          return (
                            <button
                              key={label}
                              onClick={() => sendReaction(label)}
                              className="h-6 px-1 rounded border font-bold transition-all hover:scale-110 active:scale-95"
                              style={{
                                fontSize: r === '10' ? 9 : 10,
                                color,
                                borderColor: 'rgba(255,255,255,0.12)',
                                background: 'rgba(255,255,255,0.05)',
                                minWidth: r === '10' ? 22 : 18,
                              }}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}

                {/* Images grid */}
                {activeCategory === IMAGES_IDX && (
                  <div>
                    {customImages.length > 0 && (
                      <div className="p-2 grid grid-cols-4 gap-1.5" style={{ maxHeight: 180, overflowY: 'auto' }}>
                        {customImages.map(img =>
                          editImgId === img.id ? (
                            <div key={img.id} className="col-span-4 flex items-center gap-1">
                              <input
                                value={editImgName}
                                onChange={e => setEditImgName(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') saveImgName(img.id); if (e.key === 'Escape') setEditImgId(null); }}
                                className="flex-1 h-7 px-2 rounded-lg border text-[11px] bg-transparent outline-none"
                                style={{ borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                                maxLength={24}
                                autoFocus
                              />
                              <button onClick={() => saveImgName(img.id)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-green-500/20" style={{ color: '#4ade80' }}>
                                <Check className="w-3 h-3" />
                              </button>
                              <button onClick={() => setEditImgId(null)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10" style={{ color: 'rgba(255,255,255,0.3)' }}>
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div key={img.id} className="relative group">
                              <button
                                onClick={() => sendImageReaction(img.data)}
                                className="w-full aspect-square rounded-lg border overflow-hidden transition-all hover:scale-105 active:scale-95 flex items-center justify-center"
                                style={{ borderColor: 'rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)' }}
                              >
                                <img src={img.data} alt={img.name} className="max-w-full max-h-full object-contain" />
                              </button>
                              <div className="text-center text-[8px] mt-0.5 truncate px-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{img.name}</div>
                              <div className="absolute top-0.5 right-0.5 hidden group-hover:flex gap-0.5">
                                <button onClick={() => { setEditImgId(img.id); setEditImgName(img.name); }}
                                  className="w-4 h-4 flex items-center justify-center rounded bg-black/60 hover:bg-blue-500/40"
                                  style={{ color: 'rgba(255,255,255,0.7)' }}>
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                                <button onClick={() => removeImg(img.id)}
                                  className="w-4 h-4 flex items-center justify-center rounded bg-black/60 hover:bg-red-500/40"
                                  style={{ color: 'rgba(255,255,255,0.7)' }}>
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                    {customImages.length === 0 && (
                      <div className="px-3 py-4 text-center text-[11px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
                        Upload images to use as reactions
                      </div>
                    )}
                    <div className="px-2 pb-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                      <input ref={imgFileRef} type="file" accept="image/*" className="hidden" onChange={handleImgUpload} />
                      <button
                        onClick={() => imgFileRef.current?.click()}
                        disabled={imgUploading}
                        className="w-full mt-2 flex items-center justify-center gap-1.5 h-7 rounded-lg border text-[11px] font-bold transition-all hover:bg-white/8 disabled:opacity-40"
                        style={{ borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.45)' }}
                      >
                        <Upload className="w-3 h-3" />
                        {imgUploading ? 'Processing...' : 'Upload Image'}
                      </button>
                      {imgError && <p className="text-[10px] text-red-400 text-center mt-1">{imgError}</p>}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex items-center justify-between px-3 py-1.5 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>
                {!isSearching && activeCategory < CARDS_IDX ? 'Reactions appear on everyone\'s screen' : ''}
              </span>
              <button
                onClick={toggleLocalMute}
                className="flex items-center gap-1 h-6 px-2 rounded-lg border text-[10px] font-bold transition-all"
                style={
                  locallyMuted
                    ? { background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)', color: 'rgba(239,68,68,0.8)' }
                    : { background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
                }
                title={locallyMuted ? 'Enable reactions' : 'Disable reactions locally'}
              >
                {locallyMuted ? <BellOff className="w-3 h-3" /> : <Bell className="w-3 h-3" />}
                {locallyMuted ? 'Muted' : 'Mute'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
