type Pair = [string, string];
type Story = { id: string; theme: number; title: Pair; questions: [Pair, Pair, Pair] };

// These IDs also identify the question in chat history and the recording cue sheet.
export const stories: Story[] = [
  {
    id: "story-01",
    theme: 0,
    title: ["今年有哪一天，你想退掉回程票？", "When did you want to cancel your ticket home?"],
    questions: [
      ["那天有什么事让你舍不得走？", "What made it so hard to leave that day?"],
      ["回去以后，有什么在等你？", "What was waiting for you back home?"],
      ["后来你是怎么做决定的？", "How did you finally decide?"],
    ],
  },
  {
    id: "story-02",
    theme: 0,
    title: ["今年最贵的那次自由，花掉了什么？", "When did freedom come at a steep price this year?"],
    questions: [
      ["当时你终于可以做什么了？", "What were you finally free to do?"],
      ["谁跟你一起承担了代价？", "Who shared the cost with you?"],
      ["这笔账，今天你还愿意签字吗？", "Would you sign up for that deal again?"],
    ],
  },
  {
    id: "story-03",
    theme: 0,
    title: ["有哪次报喜，你把后半句咽了回去？", "What did you leave out when you shared good news?"],
    questions: [
      ["你当时在跟谁说话？", "Who were you talking to?"],
      ["怕对方担心，还是自己也没想好？", "Were you sparing them worry or still unsure yourself?"],
      ["今晚想把后半句说完吗？", "Would you like to finish the sentence tonight?"],
    ],
  },
  {
    id: "story-04",
    theme: 0,
    title: ["哪一笔没赚到的钱，让你睡了个好觉？", "What money did you turn down and sleep better for it?"],
    questions: [
      ["接下那份活，你得推掉什么？", "What would you have had to cancel to say yes?"],
      ["拒绝之前，你算了多久的账？", "How long did you spend doing the sums?"],
      ["空出来的时间，后来怎么过了？", "What did you do with the time you kept?"],
    ],
  },
  {
    id: "story-05",
    theme: 0,
    title: ["今年搬走时，你最舍不得扔什么？", "What was hardest to let go of when you moved?"],
    questions: [
      ["它是怎么到你手里的？", "How did it come into your hands?"],
      ["拿起它，会想起哪一段日子？", "Which part of your life comes back when you hold it?"],
      ["它最后跟你走了吗？", "Did you end up taking it with you?"],
    ],
  },
  {
    id: "story-06",
    theme: 0,
    title: ["今年的哪次告别，当时没觉得是最后一次？", "Which goodbye did you not realise would be the last?"],
    questions: [
      ["还记得最后聊的是什么吗？", "Do you remember the last thing you talked about?"],
      ["后来在哪个瞬间意识到了？", "When did it dawn on you?"],
      ["从那以后，你怎么跟人道别？", "How do you say goodbye now?"],
    ],
  },
  {
    id: "story-07",
    theme: 0,
    title: ["这一年，谁见过你最狼狈的样子？", "Who saw you at your most vulnerable this year?"],
    questions: [
      ["当时你最想藏起什么？", "What were you trying to hide?"],
      ["对方做了什么，让你能缓一口气？", "What did they do that let you breathe a little?"],
      ["后来你们之间有什么变化？", "What changed between you afterwards?"],
    ],
  },
  {
    id: "story-08",
    theme: 0,
    title: [
      "哪件没做成的事，你还愿意写进年终回顾？",
      "Which unfinished effort belongs in your year in review?",
    ],
    questions: [
      ["最接近成功的是哪一刻？", "When did you come closest?"],
      ["中间有谁陪你走了一段？", "Who walked part of the way with you?"],
      ["给这件事起个标题，你会写什么？", "What title would you give that chapter?"],
    ],
  },
  {
    id: "story-09",
    theme: 1,
    title: ["在 CMI，哪次你发现有人给你留了位置？", "When did you find someone had saved you a seat at CMI?"],
    questions: [
      ["那天你原本打算坐在哪儿？", "Where had you planned to sit?"],
      ["哪个小动作让你放松下来了？", "What gesture put you at ease?"],
      ["下次你会给谁留个位子？", "Who will you save a seat for next time?"],
    ],
  },
  {
    id: "story-10",
    theme: 1,
    title: ["清迈的哪一顿饭，你记住了整桌人？", "Which meal in Chiang Mai left every face in your memory?"],
    questions: [
      ["谁最后一个坐下来吃？", "Who was the last to sit down and eat?"],
      ["桌上哪句话，后来你还提过？", "What line from that table have you quoted since?"],
      ["要是再聚一桌，还想加哪道菜？", "What would you add to the menu for a reunion?"],
    ],
  },
  {
    id: "story-11",
    theme: 1,
    title: ["今年谁记住了你随口说过的小事？", "Who remembered a small thing you said in passing?"],
    questions: [
      ["你自己还记得说过这句话吗？", "Did you even remember saying it?"],
      ["对方在什么时候提起来的？", "When did they bring it up?"],
      ["你也悄悄记着谁的一句话？", "Whose words have you quietly carried with you?"],
    ],
  },
  {
    id: "story-12",
    theme: 1,
    title: ["在清迈，哪条回家的路让你走得特别慢？", "Which walk home in Chiang Mai did you take slowly?"],
    questions: [
      ["路上有什么声音或味道？", "What could you hear or smell?"],
      ["那段路上，你是一个人吗？", "Were you walking alone?"],
      ["如果今晚再走一遍，想在哪儿停下？", "Where would you stop if you walked it tonight?"],
    ],
  },
  {
    id: "story-13",
    theme: 1,
    title: ["什么时候，你在客栈里忘了自己是客人？", "When did you forget you were a guest at the inn?"],
    questions: [
      ["那会儿你手上在忙什么？", "What were your hands busy doing?"],
      ["是谁让你放心插手的？", "Who made you feel welcome to pitch in?"],
      ["后来有没有新来的人找你帮忙？", "Did a newcomer later turn to you for help?"],
    ],
  },
  {
    id: "story-14",
    theme: 1,
    title: ["今年哪次大笑，救了你很难熬的一天？", "Which laugh got you through a hard day?"],
    questions: [
      ["在笑出来之前，你正为什么发愁？", "What had been weighing on you?"],
      ["可以把那个场面再演一下吗？", "Can you act out the moment?"],
      ["那天的麻烦最后怎么办了？", "What became of that day's trouble?"],
    ],
  },
  {
    id: "story-15",
    theme: 1,
    title: ["有哪次搭把手，最后交到了朋友？", "When did lending a hand turn into a friendship?"],
    questions: [
      ["当时缺人做什么？", "What did someone need a hand with?"],
      ["你们是从哪句话开始聊远了的？", "What took the conversation somewhere unexpected?"],
      ["后来第一次单独约见是为了什么？", "What brought you together the next time?"],
    ],
  },
  {
    id: "story-16",
    theme: 1,
    title: ["今年你收到过最合心意的邀请是什么？", "Which invitation came at just the right time?"],
    questions: [
      ["收到消息那一刻，你在哪里？", "Where were you when the message came?"],
      ["如果没去，那晚你本来会怎么过？", "What would you have done that evening instead?"],
      ["谁还在等这样一句「一起来吧」？", "Who else might be waiting to hear “come along”?"],
    ],
  },
  {
    id: "story-17",
    theme: 1,
    title: ["从早市到饭桌，哪个瞬间最像过年？", "When did it feel like New Year, from market to table?"],
    questions: [
      ["家乡过年也有这个画面吗？", "Does that happen back home at New Year too?"],
      ["你想把这一幕拍给谁看？", "Who would you send a picture of that moment to?"],
      ["明年还想把哪件小事留在饭桌上？", "What small tradition should return to the table next year?"],
    ],
  },
  {
    id: "story-18",
    theme: 2,
    title: ["今年哪句批评，你隔了很久才听进去？", "Which criticism took you a while to hear?"],
    questions: [
      ["当时最想反驳哪一点？", "What did you want to push back on?"],
      ["后来发生什么，让你重新想起它？", "What brought the comment back to you?"],
      ["现在你认同哪部分，还保留哪部分意见？", "Which part rings true now, and where do you still disagree?"],
    ],
  },
  {
    id: "story-19",
    theme: 2,
    title: ["你在哪一刻发现，自己也能开口求助？", "When did you realise you could ask for help?"],
    questions: [
      ["以前你会怎么硬扛过去？", "How would you have carried it alone before?"],
      ["你打给了谁，第一句怎么说的？", "Who did you call, and how did you start?"],
      ["得到的回应，和你担心的一样吗？", "How did their reply compare with what you feared?"],
    ],
  },
  {
    id: "story-20",
    theme: 2,
    title: ["今年你羡慕过谁，又看见了对方的哪一面？", "Whose life did you envy until you saw more of it?"],
    questions: [
      ["最初吸引你的是怎样的生活？", "What drew you to their life?"],
      ["哪次相处让你看到了背后的辛苦？", "When did you see the effort behind it?"],
      ["那份羡慕里，有什么值得你去争取？", "What in that feeling is worth pursuing for yourself?"],
    ],
  },
  {
    id: "story-21",
    theme: 2,
    title: ["有哪次争论，你赢了却高兴不起来？", "Which argument did you win and still feel sad about?"],
    questions: [
      ["你当时拼命想让对方明白什么？", "What were you desperate for them to understand?"],
      ["散场以后，你才听懂哪句话？", "What did you only understand afterwards?"],
      ["如果能重开个头，你会怎么说？", "How would you open that conversation today?"],
    ],
  },
  {
    id: "story-22",
    theme: 2,
    title: ["今年有哪件事，你终于允许自己做得一般？", "What did you finally let yourself be average at?"],
    questions: [
      ["这个标准最早是谁定的？", "Whose standard were you trying to meet?"],
      ["第一次没做到满分，发生了什么？", "What happened the first time you fell short?"],
      ["省下的那份心力用在了哪儿？", "Where did the energy you saved go?"],
    ],
  },
  {
    id: "story-23",
    theme: 2,
    title: ["身体今年用什么办法让你停了下来？", "How did your body get you to slow down this year?"],
    questions: [
      ["最早的信号是什么？", "What was the first signal?"],
      ["停下来那几天，什么事照样运转？", "What kept running while you rested?"],
      ["你现在会提前替自己安排什么？", "What do you make room for in advance now?"],
    ],
  },
  {
    id: "story-24",
    theme: 2,
    title: [
      "在清迈摆一次摊，能看清自己什么？",
      "What can a day behind a market stall teach you about yourself?",
    ],
    questions: [
      ["给自己的东西标价时，你犹豫了吗？", "Did you hesitate when setting a price?"],
      ["有没有人停下来，说了句意外的话？", "Did a passerby say something that surprised you?"],
      ["收摊时，除了钱你还带走了什么？", "What did you take home besides money?"],
    ],
  },
  {
    id: "story-25",
    theme: 2,
    title: ["今年你改口说「我不知道」以后，发生了什么？", "What happened when you said “I don't know”?"],
    questions: [
      ["那一刻，最怕谁听见？", "Whose reaction worried you most?"],
      ["有没有人接着讲了真心话？", "Did someone else open up too?"],
      ["后来这个问题有人接着想吗？", "Who kept working on that question?"],
    ],
  },
  {
    id: "story-26",
    theme: 2,
    title: [
      "有哪个一直想去的地方，到了却想回家？",
      "Where did you long to go, only to miss home on arrival?",
    ],
    questions: [
      ["出发前，你以为在那里能找到什么？", "What had you hoped to find there?"],
      ["你最想念家里的哪个日常？", "Which daily ritual did you miss?"],
      ["现在你说「回家」，指的是哪里？", "Where do you mean when you say “home” now?"],
    ],
  },
  {
    id: "story-27",
    theme: 2,
    title: ["在 CMI，有没有一晚你觉得自己格格不入？", "Was there a night at CMI when you felt out of place?"],
    questions: [
      ["从哪个瞬间开始想离开？", "When did you first feel like leaving?"],
      ["那时你希望有人怎么靠近你？", "How would you have liked someone to approach you?"],
      ["下次见到落单的人，你会怎么做？", "What might you do next time someone is on their own?"],
    ],
  },
  {
    id: "story-28",
    theme: 3,
    title: [
      "今年哪次用 AI，让你重新估量了自己的本事？",
      "When did using AI change how you saw your own skills?",
    ],
    questions: [
      ["它几秒就做完的事，你当初学了多久？", "How long had you spent learning what it did in seconds?"],
      ["你是怎么判断它做得好不好的？", "How could you tell whether it did a good job?"],
      ["明年你还想花时间练哪一手？", "What skill is still worth practising next year?"],
    ],
  },
  {
    id: "story-29",
    theme: 3,
    title: ["哪一次，你把 AI 写好的话全部删了？", "When did you delete every word AI wrote for you?"],
    questions: [
      ["那段话准备发给谁？", "Who was supposed to receive it?"],
      ["读到哪儿，觉得这话不像自己？", "Where did it stop sounding like you?"],
      ["最后你亲手写下的第一句是什么？", "What first line did you write yourself?"],
    ],
  },
  {
    id: "story-30",
    theme: 3,
    title: ["有了 AI，你和哪位朋友聊得少了？", "Who do you talk to less now that you have AI?"],
    questions: [
      ["过去你会拿什么问题去找他？", "What did you use to ask them?"],
      ["聊完正事，你们还会聊些什么？", "What did you talk about once the question was settled?"],
      ["下次没事相求，你会怎么约他？", "How might you reach out when you need nothing at all?"],
    ],
  },
  {
    id: "story-31",
    theme: 3,
    title: ["有哪次你比 AI 更懂眼前这个人？", "When did you understand someone better than AI could?"],
    questions: [
      ["当时它建议你怎么做？", "What did it suggest you do?"],
      ["你注意到了哪个它看不见的细节？", "What detail could you see that it couldn't?"],
      ["后来，你怎么知道自己判断对了？", "How did you find out whether your instinct was right?"],
    ],
  },
  {
    id: "story-32",
    theme: 3,
    title: ["哪次 AI 给的答案，让你吃了亏？", "When did trusting an AI answer cost you?"],
    questions: [
      ["当时为什么那么容易相信它？", "Why was it so easy to believe?"],
      ["第一个发现不对劲的人是谁？", "Who noticed the problem first?"],
      ["从那以后，你会在哪一步停下来核对？", "Where do you pause to check now?"],
    ],
  },
  {
    id: "story-33",
    theme: 3,
    title: [
      "如果明年 AI 又快十倍，你敢少接一点活吗？",
      "If AI gets ten times faster, would you take on less work?",
    ],
    questions: [
      ["要有多少底气，才敢留一天空白？", "What would it take to leave a day free?"],
      ["谁能决定省下来的时间怎么用？", "Who gets to decide how that time is spent?"],
      ["如果下周就空出一天，你最想怎么过？", "If next week had a free day, how would you spend it?"],
    ],
  },
  {
    id: "story-34",
    theme: 4,
    title: [
      "今年哪条坏消息，后来让你做了件好事？",
      "What bad news moved you to do something good this year?",
    ],
    questions: [
      ["最初你觉得自己能做多少？", "How much did you think you could do at first?"],
      ["后来和谁一起迈出了第一步？", "Who took the first step with you?"],
      ["今天还看得见那件事的影响吗？", "Can you still see any trace of what you did?"],
    ],
  },
  {
    id: "story-35",
    theme: 4,
    title: ["你在哪个年轻人身上，看见了值得期待的未来？", "Which young person gave you hope for the future?"],
    questions: [
      ["对方做了哪件你当年不敢做的事？", "What did they dare to do that you wouldn't have?"],
      ["哪句话让你回去以后还一直在想？", "What did they say that stayed with you?"],
      ["如果能帮上一点忙，你愿意做什么？", "What would you offer if they could use a hand?"],
    ],
  },
  {
    id: "story-36",
    theme: 4,
    title: [
      "要是明年收入少一半，你会先保住什么？",
      "If your income halved next year, what would you protect first?",
    ],
    questions: [
      ["哪笔开支你舍不得砍？", "Which expense would be hardest to cut?"],
      ["你心里那条「够用」的线，怎么定的？", "How did you decide what counts as enough?"],
      ["有没有一件事，可以和朋友分担？", "What could you share with a friend?"],
    ],
  },
  {
    id: "story-37",
    theme: 4,
    title: [
      "十年后，你还想拖着箱子到处走吗？",
      "Ten years from now, will you still want to live out of a suitcase?",
    ],
    questions: [
      ["现在出发前，你最期待什么？", "What do you look forward to before a trip now?"],
      ["有哪一刻，你开始想要固定的住处？", "When have you wished for a permanent address?"],
      ["什么样的日常，能让你愿意留下来？", "What kind of everyday life could make you stay?"],
    ],
  },
  {
    id: "story-38",
    theme: 4,
    title: [
      "以后再回清迈，你最怕哪样东西消失？",
      "What would you hate to find gone on your next visit to Chiang Mai?",
    ],
    questions: [
      ["第一次遇见它是在哪一天？", "When did you first come across it?"],
      ["是谁一直在照看它？", "Who has been looking after it?"],
      ["趁现在还在，你想为它做什么？", "What would you like to do while it's still here?"],
    ],
  },
  {
    id: "story-39",
    theme: 4,
    title: ["如果客栈再搬一次，我们会在哪里见面？", "If the guesthouse moved again, where would we meet?"],
    questions: [
      ["你会先给谁发消息？", "Who would you message first?"],
      ["搬家那天，什么值得大家一起带走？", "What would you want us to take along together?"],
      ["没有固定的院子，哪件事你愿意张罗？", "What would you organise without a courtyard to meet in?"],
    ],
  },
  {
    id: "story-40",
    theme: 4,
    title: [
      "未来越难猜，你越想把哪件事学扎实？",
      "As the future gets harder to predict, what do you want to learn well?",
    ],
    questions: [
      ["今年哪件事让你有了这个念头？", "What happened this year to put it on your mind?"],
      ["身边谁是你愿意跟着学的人？", "Who nearby would you love to learn from?"],
      ["怎样才算真能独当一面了？", "How will you know you can handle it on your own?"],
    ],
  },
  {
    id: "story-41",
    theme: 4,
    title: ["今年有什么事，让你又愿意相信陌生人了？", "What made you willing to trust a stranger again?"],
    questions: [
      ["当时你冒了多大的险？", "What were you risking at the time?"],
      ["对方做了什么，让你觉得心里有底？", "What did they do to put you at ease?"],
      ["以后再遇到这种事，你会守住哪条线？", "What boundary would you keep next time?"],
    ],
  },
  {
    id: "story-42",
    theme: 5,
    title: ["2027 年，你想和谁恢复联系？", "Who would you like to get back in touch with in 2027?"],
    questions: [
      ["你们上一次好好说话是什么时候？", "When did you last really talk?"],
      ["这条消息为什么一直没发出去？", "What kept you from sending that message?"],
      ["如果只发一句，你会怎么开头？", "If you sent just one line, what would it say?"],
    ],
  },
  {
    id: "story-43",
    theme: 5,
    title: [
      "明年，你想把星期几的晚上留给自己？",
      "Which evening of the week would you keep for yourself next year?",
    ],
    questions: [
      ["今年这个时间通常在忙什么？", "What usually filled that evening this year?"],
      ["有件喜欢的事，你多久没碰了？", "How long has it been since you did something you love?"],
      ["下次有人约你加班，你准备怎么说？", "What will you say the next time someone asks you to work late?"],
    ],
  },
  {
    id: "story-44",
    theme: 5,
    title: ["2027 年，你愿意在哪件事上重新当个新手？", "What would you start from scratch in 2027?"],
    questions: [
      ["想学它的念头是哪年冒出来的？", "When did you first want to learn it?"],
      ["谁在旁边，你就不怕出丑？", "Who makes it feel fine to look foolish?"],
      ["第一件做得很笨拙的作品，想给谁看？", "Who gets to see your first clumsy attempt?"],
    ],
  },
  {
    id: "story-45",
    theme: 5,
    title: [
      "明年回家，你想让家里人真正了解你哪一点？",
      "What do you want your family to understand about you next year?",
    ],
    questions: [
      ["每次回家，哪个问题最难回答？", "Which question is hardest to answer back home?"],
      ["你猜他们心里最担心什么？", "What do you think worries them most?"],
      ["带他们过一天你的日子，你会怎么安排？", "How would you show them a day in your life?"],
    ],
  },
  {
    id: "story-46",
    theme: 5,
    title: [
      "明年，想和父母一起折腾件什么事？",
      "What adventure would you like to have with your parents next year?",
    ],
    questions: [
      ["他们自己提过什么愿望？", "What have they said they would love to do?"],
      ["上一次一家人出门，谁在照顾谁？", "On your last family outing, who looked after whom?"],
      ["如果只能抽出半天，你们可以去哪儿？", "Where could you go together with just half a day?"],
    ],
  },
  {
    id: "story-47",
    theme: 5,
    title: [
      "如果 CMI 明年只办一场活动，你愿意办哪场？",
      "If CMI held just one event next year, what would you host?",
    ],
    questions: [
      ["你最想让哪两种人坐到一起？", "Who would you like to bring to the same table?"],
      ["你愿意亲手负责哪一部分？", "Which part would you take on yourself?"],
      ["散场时看到什么，你会觉得值了？", "What would make it feel worthwhile as everyone headed home?"],
    ],
  },
  {
    id: "story-48",
    theme: 5,
    title: [
      "明年的愿望里，有哪一个说出来有点难为情？",
      "Which wish for next year feels a little embarrassing to say aloud?",
    ],
    questions: [
      ["要是没有人评价，你会怎么说？", "How would you put it if nobody judged you?"],
      ["这个念头最早出现在哪个瞬间？", "When did you first catch yourself wanting it?"],
      ["你希望今晚听到它的人怎么回应？", "What would you like to hear back tonight?"],
    ],
  },
  {
    id: "story-49",
    theme: 5,
    title: [
      "今晚坐在火边的人，明年可以替你记着什么？",
      "What could the people by this fire remember for you next year?",
    ],
    questions: [
      ["过去哪次，你差点忘了自己的约定？", "When did you almost forget a promise to yourself?"],
      ["哪天提醒你，时机刚刚好？", "When would a reminder land at the right moment?"],
      ["那时你希望收到怎样的一句话？", "What would you want that message to say?"],
    ],
  },
  {
    id: "story-50",
    theme: 5,
    title: [
      "明年再围着这堆火，你希望能讲个什么故事？",
      "What story do you hope to tell around this fire next year?",
    ],
    questions: [
      ["故事里的第一幕发生在哪儿？", "Where does the first scene take place?"],
      ["最难的那一段，谁会陪你走？", "Who might be there for the hardest part?"],
      ["明早醒来，你能先做哪件小事？", "What small thing could you do when you wake up tomorrow?"],
    ],
  },
];

const byId = new Map(stories.map((s) => [s.id, s]));
export function storyFor(id: string) {
  return byId.get(id);
}

const key = "cmi-nye-2026:stories";
let fallback: string[] | undefined;

// Only drawing consumes a card. Opening a follow-up or following the host leaves the deck intact.
export function drawStory(current: string) {
  let history: unknown = fallback;
  if (!fallback) {
    try {
      history = JSON.parse(sessionStorage.getItem(key) || "[]");
    } catch {
      // Storage may be unavailable, including in the offline projection.
    }
  }
  const drawn = new Set<string>(Array.isArray(history) ? history.filter((id) => byId.has(id)) : []);
  const last = Array.from(drawn).at(-1);
  if (drawn.size === stories.length) drawn.clear();
  const remaining = stories.filter((s) => !drawn.has(s.id));
  const different = remaining.filter((s) => s.id !== current && s.id !== last);
  const previous = storyFor(current) ?? storyFor(last ?? "");
  const fresh = different.filter((s) => s.theme !== previous?.theme);
  const options = fresh.length ? fresh : different.length ? different : remaining;
  const next = options[Math.floor(Math.random() * options.length)].id;
  drawn.add(next);
  const ids = Array.from(drawn);
  try {
    sessionStorage.setItem(key, JSON.stringify(ids));
    fallback = undefined;
  } catch {
    fallback = ids;
  }
  return next;
}
