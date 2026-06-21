let allData = [];
let pool = []; 
let quizItems = []; 
let currentIndex = 0;
let wrongItems = []; 
let currentMode = 'flashcard';
let choiceLocked = false;

const files = [
    { unit: 'U7', type: 'words', url: 'U7_words.json' },
    { unit: 'U7', type: 'idioms', url: 'U7_idioms.json' },
    { unit: 'U8', type: 'words', url: 'U8_words.json' },
    { unit: 'U8', type: 'idioms', url: 'U8_idioms.json' },
    { unit: 'U9', type: 'words', url: 'U9_words.json' },
    { unit: 'U9', type: 'idioms', url: 'U9_idioms.json' }
];

async function loadAllData() {
    try {
        for (let file of files) {
            const response = await fetch(file.url);
            if (!response.ok) throw new Error(`無法讀取 ${file.url}`);
            const data = await response.json();
            
            data.forEach(item => {
                allData.push({
                    unit: file.unit,
                    type: file.type,
                    word: (item.word || '').trim(),
                    phonetic: item.phonetic || '',
                    meaning: (item.meaning || '').trim(),
                    exampleSentence: item.exampleSentence || '',
                    translation: item.translation || ''
                });
            });
        }
        document.getElementById('loading').style.display = 'none';
        document.getElementById('setup-section').classList.add('active');
        updatePoolCount();
    } catch (error) {
        document.getElementById('loading').innerText = '數據同步失敗，請檢查檔案結構與執行環境。';
        console.error(error);
    }
}

document.querySelectorAll('.unit-cb, .type-cb').forEach(cb => {
    cb.addEventListener('change', updatePoolCount);
});

function filterData() {
    const selectedUnits = Array.from(document.querySelectorAll('.unit-cb:checked')).map(cb => cb.value);
    const selectedTypes = Array.from(document.querySelectorAll('.type-cb:checked')).map(cb => cb.value);
    return allData.filter(item => selectedUnits.includes(item.unit) && selectedTypes.includes(item.type));
}

function updatePoolCount() {
    const filtered = filterData();
    document.getElementById('selected-count').innerText = filtered.length;
    document.getElementById('start-btn').disabled = filtered.length === 0;
}

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

document.getElementById('start-btn').addEventListener('click', () => {
    pool = filterData();
    if(pool.length === 0) return;
    
    wrongItems = [];
    currentMode = document.querySelector('input[name="mode"]:checked').value;
    quizItems = shuffle([...pool]).slice(0, 30);
    currentIndex = 0;
    
    showQuizSection();
});

function showQuizSection() {
    document.getElementById('setup-section').classList.remove('active');
    document.getElementById('result-section').classList.remove('active');
    document.getElementById('quiz-section').classList.add('active');
    renderQuestion();
}

function renderQuestion() {
    if (currentIndex >= quizItems.length) {
        showResult();
        return;
    }

    choiceLocked = false;
    const item = quizItems[currentIndex];
    
    const progressPercent = (currentIndex / quizItems.length) * 100;
    document.getElementById('progress-bar').style.width = `${progressPercent}%`;
    document.getElementById('quiz-index').innerText = `${currentIndex + 1} / ${quizItems.length}`;
    document.getElementById('quiz-source-info').innerText = `${item.unit} // ${item.type.toUpperCase()}`;

    document.getElementById('mode-flashcard-area').style.display = 'none';
    document.getElementById('mode-choice-area').style.display = 'none';
    document.getElementById('mode-spelling-area').style.display = 'none';

    if (currentMode === 'flashcard') {
        document.getElementById('mode-flashcard-area').style.display = 'block';
        const fc = document.getElementById('flashcard');
        fc.classList.remove('flipped');
        document.getElementById('fc-front-word').innerText = item.word;
        document.getElementById('fc-front-phone').innerText = item.phonetic;
        document.getElementById('fc-back-meaning').innerText = item.meaning;
        document.getElementById('fc-back-example').innerHTML = `${item.exampleSentence}<br><span style="color:var(--text-secondary); font-size:0.95rem; display:block; margin-top:12px; font-weight:600;">${item.translation}</span>`;
    } 
    else if (currentMode === 'choice_zh' || currentMode === 'choice_en') {
        document.getElementById('mode-choice-area').style.display = 'block';
        document.getElementById('choice-next-btn').style.display = 'none';
        document.getElementById('choice-skip-btn').style.display = 'block';
        
        const isZh = currentMode === 'choice_zh';
        document.getElementById('choice-question').innerText = isZh ? item.word : item.meaning;
        
        let sameTypePool = allData.filter(p => p.type === item.type && p.word !== item.word);
        if (sameTypePool.length < 3) {
            sameTypePool = allData.filter(p => p.word !== item.word);
        }

        let distractors = shuffle(sameTypePool).slice(0, 3);
        let options = [item, ...distractors];
        options = shuffle(options);

        const optionsContainer = document.getElementById('choice-options');
        optionsContainer.innerHTML = '';
        
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.innerText = isZh ? opt.meaning : opt.word;
            btn.onclick = () => checkChoice(btn, opt, item);
            optionsContainer.appendChild(btn);
        });
    } 
    else if (currentMode === 'spelling') {
        document.getElementById('mode-spelling-area').style.display = 'block';
        document.getElementById('spelling-next').style.display = 'none';
        document.getElementById('spelling-submit').style.display = 'block';
        document.getElementById('spelling-feedback').className = 'feedback';
        
        const input = document.getElementById('spelling-input');
        input.value = '';
        input.disabled = false;
        
        document.getElementById('spelling-chinese').innerText = item.meaning;
        let lenHint = item.word.replace(/[A-Za-z0-9]/g, '_');
        document.getElementById('spelling-hint').innerText = `結構提示：${lenHint} (${item.word.length} 碼)`;
        
        input.focus();
    }
}

function toggleFlashcard() {
    document.getElementById('flashcard').classList.toggle('flipped');
}

function handleFlashcardResult(know) {
    if (!know) {
        wrongItems.push(quizItems[currentIndex]);
    }
    currentIndex++;
    renderQuestion();
}

function checkChoice(selectedBtn, selectedOpt, correctItem) {
    if (choiceLocked) return;
    choiceLocked = true;

    document.getElementById('choice-skip-btn').style.display = 'none';
    const isCorrect = (selectedOpt.word === correctItem.word);
    
    if (isCorrect) {
        selectedBtn.classList.add('correct');
    } else {
        selectedBtn.classList.add('wrong');
        wrongItems.push(correctItem);
        
        const buttons = document.querySelectorAll('.option-btn');
        buttons.forEach(btn => {
            const targetText = currentMode === 'choice_zh' ? correctItem.meaning : correctItem.word;
            if(btn.innerText === targetText) {
                btn.classList.add('correct');
            }
        });
    }
    document.getElementById('choice-next-btn').style.display = 'block';
}

function handleChoiceSkip() {
    if (choiceLocked) return;
    choiceLocked = true;

    const correctItem = quizItems[currentIndex];
    wrongItems.push(correctItem);

    document.getElementById('choice-skip-btn').style.display = 'none';

    const buttons = document.querySelectorAll('.option-btn');
    buttons.forEach(btn => {
        const targetText = currentMode === 'choice_zh' ? correctItem.meaning : correctItem.word;
        if(btn.innerText === targetText) {
            btn.classList.add('correct');
        }
    });

    document.getElementById('choice-next-btn').style.display = 'block';
}

function checkSpelling() {
    const input = document.getElementById('spelling-input');
    const feedback = document.getElementById('spelling-feedback');
    const correctItem = quizItems[currentIndex];
    
    const userAns = input.value.trim().toLowerCase();
    const correctAns = correctItem.word.toLowerCase();
    
    input.disabled = true;
    document.getElementById('spelling-submit').style.display = 'none';
    
    if (userAns === correctAns) {
        feedback.innerText = "結構精確對應";
        feedback.className = "feedback correct";
    } else {
        feedback.innerText = `未精確對應，標準解答：${correctItem.word}`;
        feedback.className = "feedback wrong";
        wrongItems.push(correctItem);
    }
    
    document.getElementById('spelling-next').style.display = 'block';
}

function nextQuestion() {
    currentIndex++;
    renderQuestion();
}

function showResult() {
    document.getElementById('quiz-section').classList.remove('active');
    document.getElementById('result-section').classList.add('active');
    
    const total = quizItems.length;
    const wrongCount = wrongItems.length;
    const correctCount = total - wrongCount;
    const score = Math.round((correctCount / total) * 100);
    
    document.getElementById('result-score').innerText = `${score}%`;
    document.getElementById('result-text').innerText = `本次完成 ${total} 項，熟練對應 ${correctCount} 項，尚待加強 ${wrongCount} 項。`;

    const bookshelf = document.getElementById('wrong-bookshelf');
    if (wrongCount > 0) {
        bookshelf.style.display = 'block';
        const listContainer = document.getElementById('wrong-list');
        listContainer.innerHTML = '';
        
        const uniqueWrong = [...new Set(wrongItems)];
        uniqueWrong.forEach(item => {
            const div = document.createElement('div');
            div.className = 'review-item';
            div.innerHTML = `<span class="eng">${item.word}</span><span class="zh">${item.meaning}</span>`;
            listContainer.appendChild(div);
        });
    } else {
        bookshelf.style.display = 'none';
    }
}

function startWrongReview() {
    quizItems = shuffle([...new Set(wrongItems)]);
    wrongItems = [];
    currentIndex = 0;
    showQuizSection();
}

function backToSetup() {
    document.getElementById('result-section').classList.remove('active');
    document.getElementById('setup-section').classList.add('active');
    updatePoolCount();
}

document.getElementById('spelling-input').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        if(document.getElementById('spelling-submit').style.display !== 'none') {
            checkSpelling();
        } else if(document.getElementById('spelling-next').style.display !== 'none') {
            nextQuestion();
        }
    }
});

loadAllData();