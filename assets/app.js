'use strict';

/* منصة أ/ شريف الدمرداش — تطبيق صفحة واحدة بدون أي مكتبات خارجية */

var DATA = null;

var GRADE_ORDER = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
var GRADE_LABEL = { g1: 'الأول الابتدائي', g2: 'الثاني الابتدائي', g3: 'الثالث الابتدائي', g4: 'الرابع الابتدائي', g5: 'الخامس الابتدائي', g6: 'السادس الابتدائي' };
var GRADE_SHORT = { g1: 'الأول', g2: 'الثاني', g3: 'الثالث', g4: 'الرابع', g5: 'الخامس', g6: 'السادس' };

function gradesPresent() {
    var seen = {};
    (DATA && DATA.lessons ? DATA.lessons : []).forEach(function (lesson) { if (lesson.grade) seen[lesson.grade] = 1; });
    var list = GRADE_ORDER.filter(function (grade) { return seen[grade]; });
    Object.keys(seen).forEach(function (grade) { if (GRADE_ORDER.indexOf(grade) < 0) list.push(grade); });
    return list;
}

function gradesLine() {
    var labels = gradesPresent().map(function (grade) { return GRADE_LABEL[grade] || grade; });
    if (!labels.length) return '';
    return labels.length === 1 ? labels[0] : labels.slice(0, -1).join('، ') + ' و' + labels[labels.length - 1];
}

var S = {
    student: '',
    stats: { attempts: [], asked: 0, correct: 0 },
    board: [],
    grade: 'g3',
    query: '',
    bankShown: 20,
    bankOpen: null,
    mode: 'practice',
    scope: 'all',
    unitKey: '',
    pickLesson: '',
    examGrade: '',
    count: 10,
    exam: null,
    route: '/'
};

var UNITS = [];

function store(key, fallback) {
    try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
        return fallback;
    }
}

function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
}

function buildUnits() {
    var map = {};
    var list = [];
    DATA.lessons.forEach(function (lesson) {
        var key = lesson.track === 'nafs' ? 'nafs' : lesson.grade + '-' + lesson.term + '-' + lesson.unit;
        if (!map[key]) {
            map[key] = { key: key, grade: lesson.grade, term: lesson.term, unit: lesson.unit, title: lesson.unitTitle, track: lesson.track, lessons: [] };
            list.push(map[key]);
        }
        map[key].lessons.push(lesson);
    });
    var order = ['g3-1-1', 'g3-1-2', 'g3-1-3', 'g3-1-4', 'g3-2-5', 'g4-1-1', 'nafs'];
    list.sort(function (a, b) { return order.indexOf(a.key) - order.indexOf(b.key); });
    UNITS = list;
}

function countOf(unit) {
    return unit.lessons.reduce(function (sum, lesson) { return sum + lesson.questions.length; }, 0);
}

function shuffle(items) {
    var copy = items.slice();
    for (var i = copy.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}

function poolFor(scope) {
    if (scope === 'nafs') {
        var nafs = UNITS.filter(function (unit) { return unit.track === 'nafs'; })[0];
        return { questions: nafs.lessons.reduce(function (all, l) { return all.concat(l.questions); }, []), label: 'أسئلة نافس، ثالث ابتدائي' };
    }
    if (scope === 'unit') {
        var unit = UNITS.filter(function (u) { return u.key === S.unitKey; })[0] || UNITS[0];
        return { questions: unit.lessons.reduce(function (all, l) { return all.concat(l.questions); }, []), label: unit.title };
    }
    if (scope === 'lesson') {
        var lesson = DATA.lessons.filter(function (l) { return l.slug === S.pickLesson; })[0] || DATA.lessons[0];
        return { questions: lesson.questions, label: lesson.title };
    }
    return { questions: DATA.lessons.reduce(function (all, l) { return all.concat(l.questions); }, []), label: 'كل المنهج' };
}

function fmtDate(ts) {
    try {
        var d = new Date(ts);
        return d.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' }) + '، ' + d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return '';
    }
}

function group(label, heading, inner) {
    return '<section class="group"><p class="group-label">' + esc(label) + '</p>' +
        (heading ? '<h2 class="group-heading">' + esc(heading) + '</h2>' : '') + inner + '</section>';
}

function rows(items) {
    return '<div class="rows">' + items.map(function (item) {
        return '<div class="row"><div class="row-main"><span class="row-name">' + esc(item.name) + '</span>' +
            (item.detail ? '<span class="row-detail">' + esc(item.detail) + '</span>' : '') + '</div>' +
            (item.value ? '<span class="row-value">' + esc(item.value) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
}

function facts(items) {
    return '<div class="facts">' + items.map(function (item) {
        return '<div class="fact"><span class="fact-label">' + esc(item.label) + '</span><span class="fact-value">' + esc(item.value) + '</span></div>';
    }).join('') + '</div>';
}

function chips(options, current, act, extra) {
    return '<div class="chips">' + options.map(function (option) {
        return '<button type="button" class="chip' + (option.value === current ? ' is-on' : '') + '" data-act="' + act + '" data-value="' + esc(option.value) + '"' +
            (extra ? ' ' + extra : '') + '>' + esc(option.label) + '</button>';
    }).join('') + '</div>';
}

/* ---------- views ---------- */

function viewHome() {
    return '<div class="hero"><div class="hero-figure"><img src="assets/portrait.webp" alt="صورة الأستاذ شريف الدمرداش"></div>' +
        '<div class="hero-text"><p class="kicker">منصة تعليمية</p><h1 class="hero-name">أ/ شريف الدمرداش</h1>' +
        '<p class="hero-sub">لغتي الجميلة، ' + gradesLine() + '</p>' +
        '<p class="hero-line">اختر درسك، وتدرّب، وامتحن نفسك، وتابع تقدمك خطوة بخطوة.</p></div></div>' +
        '<section class="about"><div class="about-figure"><img src="assets/teacher-2.webp" alt="صورة الأستاذ شريف الدمرداش"></div>' +
        '<div class="about-text"><h2 class="about-h">عن المعلّم</h2>' +
        '<p>أ/ شريف الدمرداش، معلّم اللغة العربية. المنصة بتجمع دروس «لغتي الجميلة» لصفوف الابتدائي في مكان واحد: شرح، وامتحانات، وواجبات، وبنك أسئلة، ومتابعة تقدم.</p></div></section>' +
        group('الدخول', '', '<p>اكتب اسمك لتبدأ. المنصة تحفظ تقدمك على هذا الجهاز، ويظهر لك في صفحة الإحصائيات.</p>' +
            '<label class="field"><span>اسمك</span><input id="name" type="text" value="' + esc(S.student) + '" placeholder="اكتب اسمك"></label>' +
            '<a class="btn" href="#/courses">ادخل المنصة</a>') +
        group('ما في المنصة', '', rows([
            { name: 'المقررات والدروس', detail: DATA.totals.lessons + ' درسًا موزعة على وحدات الصفوف، وكل درس يعرض عدد أسئلته', value: 'الدروس' },
            { name: 'الامتحانات والواجبات', detail: 'اختر درسًا أو وحدة أو المنهج كله، وحدد عدد الأسئلة، ثم راجع إجاباتك', value: 'تدريب' },
            { name: 'بنك الأسئلة', detail: DATA.totals.questions + ' سؤالًا مع الإجابة الصحيحة والتصنيف', value: 'بحث' },
            { name: 'الإحصائيات', detail: 'نتائجك وعدد الأسئلة التي حللتها ونسبتك في كل محاولة', value: 'متابعة' }
        ])) +
        facts([
            { label: 'دروس المنهج ونافس', value: DATA.totals.lessons + ' درسًا' },
            { label: 'أسئلة في البنك', value: DATA.totals.questions + ' سؤالًا' },
            { label: 'أسئلة نافس', value: DATA.totals.nafs + ' سؤالًا' }
        ]);
}

function viewCourses() {
    var out = group('الصفوف والمقررات', '', '<p>كل صف مقسوم إلى فصول دراسية، ثم وحدات، ثم دروس. افتح قسم الدروس لتختار درسًا وتبدأ التدريب.</p>');
    gradesPresent().forEach(function (grade) {
        var label = GRADE_LABEL[grade] || grade;
        var inner = '';
        [1, 2].forEach(function (term) {
            var units = UNITS.filter(function (unit) { return unit.grade === grade && unit.term === term && unit.track === 'curriculum'; });
            if (!units.length) return;
            inner += '<p class="group-label">الفصل الدراسي ' + (term === 1 ? 'الأول' : 'الثاني') + '</p>' +
                rows(units.map(function (unit) {
                    return { name: unit.title, detail: unit.lessons.length + ' دروس، ' + countOf(unit) + ' سؤالًا', value: 'الوحدة ' + unit.unit };
                }));
        });
        out += group('صف', label, inner);
    });
    var nafs = UNITS.filter(function (unit) { return unit.track === 'nafs'; })[0];
    out += group('اختبارات نافس', 'نافس، ثالث ابتدائي', rows(nafs.lessons.map(function (lesson) {
        return { name: lesson.title, detail: lesson.questions.length + ' سؤالًا', value: 'نافس' };
    })));
    out += '<a class="btn" href="#/lessons">افتح قائمة الدروس</a>';
    return out;
}

function viewLessons() {
    var gradeChips = gradesPresent().map(function (grade) { return { value: grade, label: GRADE_SHORT[grade] || grade }; });
    gradeChips.push({ value: 'nafs', label: 'نافس' });
    var out = group('الدروس', '', chips(gradeChips, S.grade, 'grade'));
    var units = UNITS.filter(function (unit) {
        return S.grade === 'nafs' ? unit.track === 'nafs' : unit.grade === S.grade && unit.track === 'curriculum';
    });
    units.forEach(function (unit) {
        var inner = '<div class="lesson-list">' + unit.lessons.map(function (lesson) {
            return '<div class="lesson-row"><div class="lesson-main"><p class="lesson-title">' + esc(lesson.title) + '</p>' +
                '<p class="lesson-meta">' + esc(lesson.kind) + '، ' + lesson.questions.length + ' سؤالًا</p></div>' +
                '<div class="lesson-actions"><button type="button" class="btn btn-sm" data-act="lesson-exam" data-slug="' + esc(lesson.slug) + '">امتحن نفسك</button>' +
                '<a class="link" href="' + esc(lesson.gamesUrl) + '" target="_blank" rel="noopener">العب ألعابه</a></div></div>';
        }).join('') + '</div>';
        out += group(unit.lessons.length + ' دروس، ' + countOf(unit) + ' سؤالًا', unit.title, inner);
    });
    return out;
}

function viewExam() {
    var exam = S.exam;
    if (exam && exam.finished) {
        var correct = exam.answers.reduce(function (sum, answer, index) { return sum + (answer === exam.items[index].correct ? 1 : 0); }, 0);
        var percent = Math.round((correct / exam.items.length) * 100);
        var wrong = exam.items.filter(function (item, index) { return exam.answers[index] !== item.correct; });
        var review = wrong.length ? group('راجع أخطاءك', '', wrong.map(function (item) {
            return '<div class="wrong-item"><p class="wrong-q">' + esc(item.q) + '</p>' +
                '<p class="wrong-a">الإجابة الصحيحة: ' + esc(item.opts[item.correct]) + '</p>' +
                (item.why ? '<p class="caption">' + esc(item.why) + '</p>' : '') +
                '<p class="caption">' + esc(item.lesson) + '</p></div>';
        }).join('')) : '<div class="callout good"><p class="callout-title">كل الإجابات صحيحة</p>جرّب عددًا أكبر من الأسئلة أو مجالًا أوسع.</div>';
        return group(exam.label, 'النتيجة', '<p class="question">أجبت عن ' + correct + ' من ' + exam.items.length + ' إجابة صحيحة، أي ' + percent + ' بالمئة.</p>' +
            facts([
                { label: 'النوع', value: exam.mode === 'practice' ? 'واجب تدريبي' : 'امتحان' },
                { label: 'الدرجة', value: correct + ' من ' + exam.items.length },
                { label: 'النسبة', value: percent + ' بالمئة' }
            ]) + '<div class="actions"><button type="button" class="btn" data-act="exam-new">محاولة جديدة</button>' +
            '<a class="btn btn-2" href="#/stats">الإحصائيات</a></div>') + review;
    }

    if (exam) {
        var item = exam.items[exam.idx];
        var answered = exam.picked !== null;
        var reveal = exam.mode === 'practice' && answered;
        var options = item.opts.map(function (option, index) {
            var cls = 'option';
            if (reveal) {
                if (index === item.correct) cls += ' correct';
                else if (index === exam.picked) cls += ' wrong';
            } else if (answered && index === exam.picked) cls += ' picked';
            return '<button type="button" class="' + cls + '" data-act="answer" data-i="' + index + '"' + (answered ? ' disabled' : '') + '>' +
                '<span class="option-mark">' + ['أ', 'ب', 'ج'][index] + '</span><span class="option-text">' + esc(option) + '</span></button>';
        }).join('');
        var feedback = '';
        if (reveal) {
            var right = exam.picked === item.correct;
            feedback = '<div class="callout ' + (right ? 'good' : 'bad') + '"><p class="callout-title">' + (right ? 'إجابة صحيحة' : 'إجابة غير صحيحة') + '</p>' +
                (right ? esc(item.why || 'أحسنت.') : 'الإجابة الصحيحة: ' + esc(item.opts[item.correct]) + (item.why ? '. ' + esc(item.why) : '')) + '</div>';
        }
        var nextButton = answered && !(exam.mode === 'test' && exam.idx === exam.items.length - 1)
            ? '<button type="button" class="btn" data-act="next">' + (exam.idx + 1 === exam.items.length ? 'اعرض النتيجة' : 'السؤال التالي') + '</button>'
            : '';
        return group(exam.label + '، سؤال ' + (exam.idx + 1) + ' من ' + exam.items.length,
            exam.mode === 'practice' ? 'واجب تدريبي' : 'امتحان',
            '<p><span class="cat">' + esc(item.cat) + '</span></p><p class="question">' + esc(item.q) + '</p>' +
            '<div class="options">' + options + '</div>' + feedback +
            '<div class="actions">' + nextButton + '</div>' +
            '<p class="caption">' + (exam.mode === 'test' ? 'الإجابات تظهر في النهاية.' : 'تعرف الإجابة الصحيحة بعد كل سؤال.') + '</p>');
    }

    var out = group('ابدأ من هنا', 'الامتحانات والواجبات',
        '<p>الواجب التدريبي يعرض لك الإجابة الصحيحة بعد كل سؤال. الامتحان يجمع إجاباتك ويعرض النتيجة والأخطاء في النهاية.</p>' +
        '<p class="group-label">النوع</p>' + chips([
            { value: 'practice', label: 'واجب تدريبي' },
            { value: 'test', label: 'امتحان' }
        ], S.mode, 'mode') +
        '<p class="group-label">المجال</p>' + chips([
            { value: 'lesson', label: 'درس واحد' },
            { value: 'unit', label: 'وحدة كاملة' },
            { value: 'nafs', label: 'نافس' },
            { value: 'all', label: 'كل المنهج' }
        ], S.scope, 'scope'));

    if (S.scope === 'lesson') {
        var picked = DATA.lessons.filter(function (lesson) { return lesson.slug === S.pickLesson; })[0];
        var grades = gradesPresent();
        var examGrade = S.examGrade || (picked ? picked.grade : '') || grades[0];
        if (grades.length > 1) {
            out += '<p class="group-label">الصف</p>' + chips(grades.map(function (grade) {
                return { value: grade, label: GRADE_SHORT[grade] || grade };
            }), examGrade, 'exam-grade');
        }
        out += '<div class="chips">' + DATA.lessons.filter(function (lesson) {
            return lesson.grade === examGrade;
        }).map(function (lesson) {
            return '<button type="button" class="chip' + (S.pickLesson === lesson.slug ? ' is-on' : '') + '" data-act="pick-lesson" data-slug="' + esc(lesson.slug) + '">' +
                esc(lesson.title) + ' (' + lesson.questions.length + ')</button>';
        }).join('') + '</div>';
    }
    if (S.scope === 'unit') {
        out += chips(UNITS.map(function (unit) { return { value: unit.key, label: unit.title }; }), S.unitKey || UNITS[0].key, 'unit');
    }
    out += '<p class="group-label">عدد الأسئلة</p>' + chips([
        { value: '10', label: '10' },
        { value: '20', label: '20' },
        { value: '30', label: '30' }
    ], String(S.count), 'count') +
        '<div class="actions"><button type="button" class="btn" data-act="start">ابدأ الآن</button></div>' +
        '<p class="caption">المتاح الآن ' + DATA.totals.questions + ' سؤالًا من دروس الأستاذ. الأسئلة تُختار عشوائيًا في كل محاولة.</p>';
    return out;
}

function bankResults() {
    var term = S.query.trim();
    return DATA.lessons.reduce(function (all, lesson) {
        var inGrade = S.grade === 'all' ? true : (S.grade === 'nafs' ? lesson.track === 'nafs' : lesson.grade === S.grade && lesson.track === 'curriculum');
        if (!inGrade) return all;
        lesson.questions.forEach(function (question) {
            if (!term || question.q.indexOf(term) > -1 || question.a.indexOf(term) > -1 || question.c.indexOf(term) > -1 || lesson.title.indexOf(term) > -1) {
                all.push({ lesson: lesson, question: question });
            }
        });
        return all;
    }, []);
}

function bankItems(results) {
    return results.slice(0, S.bankShown).map(function (row, index) {
        var open = S.bankOpen === index;
        return '<div class="bank-item"><button type="button" class="bank-q" data-act="bank-toggle" data-i="' + index + '">' +
            '<span class="bank-cat">' + esc(row.question.c) + '</span><span>' + esc(row.question.q) + '</span></button>' +
            (open ? '<div class="bank-a"><p class="answer">' + esc(row.question.a) + '</p>' +
                (row.question.why ? '<p class="caption">' + esc(row.question.why) + '</p>' : '') +
                '<p class="caption">' + esc(row.lesson.title) + '</p></div>' : '') + '</div>';
    }).join('');
}

function viewBank() {
    var results = bankResults();
    var out = group('بنك الأسئلة', DATA.totals.questions + ' سؤالًا من دروسك',
        '<p>ابحث بكلمة من السؤال أو الإجابة، أو صفِّ بالصف، ثم اضغط على السؤال لعرض إجابته.</p>' +
        '<label class="field"><span>ابحث في الأسئلة</span><input id="q" type="text" value="' + esc(S.query) + '" placeholder="اكتب كلمة"></label>' +
        chips([{ value: 'all', label: 'الكل' }].concat(
            gradesPresent().map(function (grade) { return { value: grade, label: GRADE_SHORT[grade] || grade }; })
        ).concat([{ value: 'nafs', label: 'نافس' }]), S.grade, 'bank-grade') +
        '<p class="caption" id="bank-count">' + results.length + ' سؤالًا مطابقًا</p>');

    out += '<div class="bank">' + bankItems(results) + '</div>';

    if (S.bankShown < results.length) {
        out += '<button type="button" class="btn btn-2" id="bank-more" data-act="bank-more">اعرض المزيد</button>';
    }
    if (!results.length) {
        out += '<div class="callout"><p class="callout-title">لا يوجد سؤال بهذه الكلمة</p>جرّب كلمة أقصر أو اختر صفًا آخر.</div>';
    }
    return out;
}

var FOLDERS = [
    { name: 'منهج سعودي، الثالث الابتدائي', href: 'https://drive.google.com/drive/folders/1FYjIAwVl9FC3AD8uvlXVHPlgobpSJive', note: 'الفصلان الأول والثاني' },
    { name: 'منهج سعودي، الرابع الابتدائي', href: 'https://drive.google.com/drive/folders/1m7eztq0Lf1iW3RuYOzU0uroGGgld53YW', note: 'ملفات الصف الرابع' },
    { name: 'ملفات تعليمية جديدة', href: 'https://drive.google.com/drive/folders/10gDMdbFHXJHN0o6gD567QgsC3sG7yExq', note: 'نسخ الدروس والعروض التفاعلية' },
    { name: 'ملفات Word بالأشكال', href: 'https://drive.google.com/drive/folders/1MpPnimE8j6O15uTn9e52qPkxPByUL1fR', note: 'أوراق عمل جاهزة للطباعة' },
    { name: 'ملفات PDF بالأشكال', href: 'https://drive.google.com/drive/folders/1TORpguUEOHKU0ElQfxaviZX_YOVHl115', note: 'نسخ PDF' },
    { name: 'نافس، الفهم القرائي', href: 'https://drive.google.com/drive/folders/1JZypfLfBMX-RmAK0iuz9JKz1zzceFthT', note: 'مجلد الأسئلة' },
    { name: 'نافس، التذوق والتحليل', href: 'https://drive.google.com/drive/folders/1mULxM3vhC0CxXu2vYi_qQDWrs5Yu4sxI', note: 'مجلد الأسئلة' },
    { name: 'نافس، اكتساب المفردات', href: 'https://drive.google.com/drive/folders/1yoob8y82JBELW0ewt9ID_FBraN5T8B_C', note: 'مجلد الأسئلة' },
    { name: 'موقع الألعاب، السورس', href: 'https://drive.google.com/drive/folders/1BQe7N9GJ3RNf8mLEV1HV7odsD7OWZ6dD', note: 'ملفات الموقع الأصلية' }
];

function fileRows(items) {
    return '<div class="file-list">' + items.map(function (item) {
        return '<div class="file-row"><div><p class="file-name">' + esc(item.name) + '</p><p class="file-note">' + esc(item.note) + '</p></div>' +
            '<a class="link" href="' + esc(item.href) + '" target="_blank" rel="noopener">' + esc(item.action || 'افتح') + '</a></div>';
    }).join('') + '</div>';
}

function viewFiles() {
    return group('الملفات', 'مكتبة الأستاذ', '<p>مجلدات المحتوى والعروض التفاعلية على درايف.</p>' + fileRows(FOLDERS) +
        '<div class="callout"><p class="callout-title">الفتح يحتاج حساب جوجل مصرحًا له</p>مجلدات درايف خاصة بحساب الأستاذ. لو فتحتها بحساب آخر فقد لا تظهر.</div>') +
        group('صفحة الألعاب', 'ألعاب لغتي الجميلة',
            '<p>كل درس له صفحة ألعاب فيها أسئلته كاملة. المنصة هنا للتدريب والمتابعة، وصفحة الألعاب للعب.</p>' +
            fileRows(DATA.lessons.slice(0, 6).map(function (lesson) {
                return { name: lesson.title, note: lesson.questions.length + ' سؤالًا', href: lesson.gamesUrl, action: 'افتح اللعبة' };
            })) +
            '<p><a class="link" href="https://flexai-sherif-bot.github.io/lughati-games/" target="_blank" rel="noopener">صفحة الألعاب كاملة</a></p>');
}

function viewStats() {
    var attempts = S.stats.attempts || [];
    var best = attempts.reduce(function (top, attempt) { return Math.max(top, Math.round((attempt.correct / attempt.total) * 100)); }, 0);
    var average = attempts.length ? Math.round(attempts.reduce(function (sum, attempt) { return sum + (attempt.correct / attempt.total) * 100; }, 0) / attempts.length) : 0;
    var out = group('الإحصائيات', S.student ? 'تقدم ' + S.student : 'تقدمك', facts([
        { label: 'محاولات مسجلة', value: String(attempts.length) },
        { label: 'أسئلة حللتها', value: String(S.stats.asked || 0) },
        { label: 'إجابات صحيحة', value: String(S.stats.correct || 0) },
        { label: 'متوسط النسبة', value: average + ' بالمئة' },
        { label: 'أفضل نسبة', value: best + ' بالمئة' }
    ]));
    out += group('آخر المحاولات', 'سجل النتائج', attempts.length
        ? '<div class="attempts">' + attempts.slice().reverse().slice(0, 15).map(function (attempt) {
            return '<div class="attempt"><div><p class="file-name">' + esc(attempt.label) + '</p>' +
                '<p class="file-note">' + esc(attempt.mode) + '، ' + esc(fmtDate(attempt.at)) + '</p></div>' +
                '<span class="score">' + attempt.correct + ' من ' + attempt.total + '</span></div>';
        }).join('') + '</div>'
        : '<div class="callout"><p class="callout-title">لا توجد محاولات بعد</p>ابدأ واجبًا أو امتحانًا من صفحة الامتحانات، وستظهر نتيجتك هنا.</div>');
    out += '<a class="btn" href="#/exam">ابدأ محاولة جديدة</a>' +
        '<p class="caption">النتائج محفوظة على هذا الجهاز فقط، ولا تنتقل إلى جهاز آخر.</p>';
    return out;
}

function viewCommunity() {
    var out = group('المجتمع', 'لوحة الصف',
        '<p>اكتب سؤالك أو ملاحظتك هنا، ثم انسخها لتشاركها مع زملائك أو مع الأستاذ في مجموعة الصف.</p>' +
        '<label class="field"><span>سؤالك أو ملاحظتك</span><input id="post" type="text" placeholder="اكتب هنا"></label>' +
        '<button type="button" class="btn" data-act="post-add">أضف إلى اللوحة</button>');
    out += group('على هذا الجهاز', 'المشاركات', S.board.length
        ? S.board.map(function (post, index) {
            return '<div class="post"><p>' + esc(post.text) + '</p><p class="caption">' + esc(fmtDate(post.at)) + '</p>' +
                '<button type="button" class="btn btn-2 btn-sm" data-act="post-copy" data-i="' + index + '">انسخ السؤال</button></div>';
        }).join('')
        : '<div class="callout"><p class="callout-title">اللوحة فارغة</p>أول مشاركة تكتبها تظهر هنا.</div>');
    out += '<div class="callout"><p class="callout-title">اللوحة على هذا الجهاز فقط</p>لا يوجد خادم يربط أجهزة الطلاب، فالمشاركات لا تظهر لغيرك. للنقاش الجماعي استخدم مجموعة الصف.</div>';
    out += group('خارج المنصة', 'روابط الصف', fileRows([
        { name: 'صفحة الألعاب التعليمية', note: 'ألعاب كل درس', href: 'https://flexai-sherif-bot.github.io/lughati-games/', action: 'افتح' },
        { name: 'بنك أسئلة نافس', note: 'ثلاثة أقسام، 1020 سؤالًا', href: '#/bank', action: 'ابحث' }
    ]));
    return out;
}

/* ---------- routing and events ---------- */

function currentRoute() {
    var hash = location.hash.replace(/^#/, '');
    return hash || '/';
}

function render() {
    S.route = currentRoute();
    var view = document.getElementById('view');
    var map = { '/': viewHome, '/courses': viewCourses, '/lessons': viewLessons, '/exam': viewExam, '/bank': viewBank, '/files': viewFiles, '/stats': viewStats, '/community': viewCommunity };
    var fn = map[S.route] || viewHome;
    view.innerHTML = fn();
    var links = document.querySelectorAll('#nav a');
    for (var i = 0; i < links.length; i += 1) {
        var route = links[i].getAttribute('data-route');
        if (route === S.route) links[i].classList.add('is-active');
        else links[i].classList.remove('is-active');
    }
    window.scrollTo(0, 0);
}

function startExam() {
    var pool = poolFor(S.scope);
    var items = shuffle(pool.questions).slice(0, Math.min(S.count, pool.questions.length)).map(function (question) {
        var opts = shuffle([question.a].concat(question.w));
        return { q: question.q, opts: opts, correct: opts.indexOf(question.a), why: question.why, cat: question.c, lesson: pool.label };
    });
    S.exam = { items: items, idx: 0, picked: null, answers: items.map(function () { return null; }), mode: S.mode, label: pool.label, finished: false };
    render();
}

function finishExam() {
    var exam = S.exam;
    var correct = exam.answers.reduce(function (sum, answer, index) { return sum + (answer === exam.items[index].correct ? 1 : 0); }, 0);
    exam.finished = true;
    S.stats.asked = (S.stats.asked || 0) + exam.items.length;
    S.stats.correct = (S.stats.correct || 0) + correct;
    S.stats.attempts = (S.stats.attempts || []).concat([{
        at: Date.now(), label: exam.label, mode: exam.mode === 'practice' ? 'واجب' : 'امتحان', total: exam.items.length, correct: correct
    }]).slice(-40);
    save('sf.stats', S.stats);
    render();
}

function onClick(event) {
    var target = event.target.closest('[data-act]');
    if (!target) return;
    var act = target.getAttribute('data-act');
    var value = target.getAttribute('data-value');
    if (act === 'grade') { S.grade = value; render(); }
    else if (act === 'mode') { S.mode = value; render(); }
    else if (act === 'scope') {
        S.scope = value;
        if (value === 'unit' && !S.unitKey) S.unitKey = UNITS[0].key;
        if (value === 'lesson' && !S.pickLesson) S.pickLesson = DATA.lessons[0].slug;
        render();
    }
    else if (act === 'unit') { S.unitKey = value; render(); }
    else if (act === 'count') { S.count = Number(value); render(); }
    else if (act === 'pick-lesson') { S.pickLesson = target.getAttribute('data-slug'); render(); }
    else if (act === 'exam-grade') {
        S.examGrade = value;
        var firstOfGrade = DATA.lessons.filter(function (lesson) { return lesson.grade === value; })[0];
        S.pickLesson = firstOfGrade ? firstOfGrade.slug : S.pickLesson;
        render();
    }
    else if (act === 'lesson-exam') {
        S.scope = 'lesson';
        S.pickLesson = target.getAttribute('data-slug');
        S.exam = null;
        location.hash = '#/exam';
        render();
    }
    else if (act === 'start') { startExam(); }
    else if (act === 'answer') {
        var exam = S.exam;
        if (!exam || exam.picked !== null) return;
        var index = Number(target.getAttribute('data-i'));
        exam.answers[exam.idx] = index;
        exam.picked = index;
        if (exam.mode === 'test' && exam.idx === exam.items.length - 1) { finishExam(); return; }
        render();
    }
    else if (act === 'next') {
        var current = S.exam;
        if (current.idx + 1 >= current.items.length) { finishExam(); return; }
        current.idx += 1;
        current.picked = current.answers[current.idx];
        render();
    }
    else if (act === 'exam-new') { S.exam = null; render(); }
    else if (act === 'bank-grade') { S.grade = value; S.bankShown = 20; S.bankOpen = null; render(); }
    else if (act === 'bank-toggle') {
        var i = Number(target.getAttribute('data-i'));
        S.bankOpen = S.bankOpen === i ? null : i;
        render();
    }
    else if (act === 'bank-more') { S.bankShown += 20; render(); }
    else if (act === 'post-add') {
        var input = document.getElementById('post');
        var text = input && input.value ? input.value.trim() : '';
        if (!text) return;
        S.board = [{ at: Date.now(), text: text }].concat(S.board).slice(0, 30);
        save('sf.board', S.board);
        render();
    }
    else if (act === 'post-copy') {
        var post = S.board[Number(target.getAttribute('data-i'))];
        if (!post) return;
        var box = document.createElement('textarea');
        box.value = post.text;
        document.body.appendChild(box);
        box.select();
        try { document.execCommand('copy'); target.textContent = 'تم النسخ'; } catch (e) { target.textContent = 'تعذر النسخ'; }
        document.body.removeChild(box);
    }
}

function onInput(event) {
    var el = event.target;
    if (el.id === 'name') { S.student = el.value; save('sf.student', S.student); }
    if (el.id === 'q') {
        S.query = el.value;
        S.bankShown = 20;
        S.bankOpen = null;
        var results = bankResults();
        var list = document.querySelector('.bank');
        if (list) list.innerHTML = bankItems(results);
        var caption = document.getElementById('bank-count');
        if (caption) caption.textContent = results.length + ' سؤالًا مطابقًا';
        var more = document.getElementById('bank-more');
        if (more) more.style.display = S.bankShown < results.length ? '' : 'none';
    }
}

function boot() {
    fetch('assets/data.json').then(function (response) { return response.json(); }).then(function (data) {
        DATA = data;
        buildUnits();
        S.student = store('sf.student', '');
        S.stats = store('sf.stats', { attempts: [], asked: 0, correct: 0 });
        S.board = store('sf.board', []);
        S.pickLesson = DATA.lessons[0].slug;
        S.unitKey = UNITS[0].key;
        document.addEventListener('click', onClick);
        document.addEventListener('input', onInput);
        window.addEventListener('hashchange', render);
        render();
    }).catch(function (error) {
        document.getElementById('view').innerHTML = '<div class="callout"><p class="callout-title">تعذر تحميل بيانات المنصة</p>' + esc(String(error)) + '</div>';
    });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') boot();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        setData: function (data) { DATA = data; buildUnits(); S.pickLesson = DATA.lessons[0].slug; S.unitKey = UNITS[0].key; },
        state: S,
        units: function () { return UNITS; },
        views: { home: viewHome, courses: viewCourses, lessons: viewLessons, exam: viewExam, bank: viewBank, files: viewFiles, stats: viewStats, community: viewCommunity },
        poolFor: poolFor,
        bankResults: bankResults
    };
}
