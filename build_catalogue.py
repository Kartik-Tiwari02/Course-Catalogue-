"""Generate the existing static catalogue from GEU course listings."""
from pathlib import Path
from difflib import SequenceMatcher
import hashlib
import json
import re

ROOT = Path(__file__).parent
source = json.loads((ROOT/'curriculum/geu-sources.json').read_text(encoding='utf8'))
legacy = json.loads((ROOT/'curriculum/legacy-images.json').read_text(encoding='utf8'))
ece_details = json.loads((ROOT/'curriculum/ece-official-details.json').read_text(encoding='utf8'))
# Academic photographs selected from the university's existing image library.
ACADEMIC_IMAGES = {
    'CSE': ['computing-lab', 'computing-students', 'study-group'],
    'ECE': ['electronics-lab', 'electronics-practical', 'computing-lab'],
    'ME': ['engineering-workshop', 'engineering-student', 'engineering-project'],
    'CIV': ['civil-fieldwork', 'engineering-project', 'engineering-workshop'],
    'EE': ['electronics-practical', 'electronics-lab', 'engineering-student'],
    'BUS': ['business-class', 'business-panel', 'business-discussion'],
    'DES': ['design-studio', 'design-desk', 'engineering-project'],
    'COM': ['commerce-reading', 'commerce-group', 'business-panel'],
    'PSY': ['clinical-learning', 'student-study', 'study-group'],
    'HM': ['commerce-group', 'study-group', 'student-study'],
}

# Preserve existing photographs that already show classes, students or practical
# learning. Replace the remaining illustrations and empty facilities.
image_manifest = json.loads((ROOT/'frontend/assets/images/course-library/manifest.json').read_text(encoding='utf8'))
programme_images = {row['page']: row['file'] for row in image_manifest}
CLASS_IMAGES = {
    f'assets/images/course-library/course-{n:03}.webp'
    for n in [1, 3, 4, 6, 7, 8, 9, 10, 11, 14, 15, 16, 18, 19, 20, 21,
              22, 23, 24, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37,
              39, 44, 61, 62, 63, 64, 66, 67, 68, 69, 70, 71, 72, 73,
              74, 75, 76, 80, 82, 84]
}
CLASS_IMAGES.update(
    f'assets/images/library/campus-{n:03}.webp'
    for n in [8, 10, 12, 13, 14, 15, 16, 18, 19, 20, 21, 23, 25, 26,
              27, 28, 29, 30, 31, 32, 41, 43, 44, 48, 62, 64, 71, 72,
              73, 75, 76]
)

# These kitchen photos were excluded from course cards and detail images.
CLASS_IMAGES.difference_update({
    'assets/images/course-library/course-027.webp',
    'assets/images/course-library/course-084.webp',
})

def academic_images(programme_id, seed):
    choices = ACADEMIC_IMAGES[programme_id]
    return tuple(f'assets/images/academic/{choices[(seed + offset) % len(choices)]}.webp'
                 for offset in (0, 1))
SCHEME_URLS = {
    'CSE':'https://geu.ac.in/uploads/page_section_attributes/wsck8QyWpcTHJO78mHZsd9BF00aUi1G5pO8e7GCM.pdf',
    'ECE':'https://dl.geu.ac.in/uploads/doc/curriculum-of-electronics-and-communication-engineering.pdf',
    'ME':'https://dl.geu.ac.in/uploads/doc/department-of-mechanical-engineering-curriculam.pdf',
    'CIV':'https://geu.ac.in/uploads/page_section_attributes/t0TzOtlwdNUxS9PiCfW8sNrqsf1IAyj14WoPm36U.pdf',
    'DES':'https://dl.geu.ac.in/uploads/doc/bdes-graphic-and-visual-communication-design-curriculum-booklet-2025-26.pdf',
    'PSY':'https://dl.geu.ac.in/uploads/doc/Curriculum-BA-Psychology.pdf',
    'HM':'https://uat.dl.geu.ac.in/uploads/doc/BHM-curriculum_compressed.pdf',
}
DESCRIPTIONS = {
    'CSE':'Explore computing from programming foundations to advanced software and intelligent systems.',
    'ECE':'Connect electronic circuits with signals, communication and embedded systems.',
    'ME':'Study materials, manufacturing, thermal systems and mechanical design.',
    'CIV':'Explore structures, construction, transportation and water engineering.',
    'EE':'Study electrical machines, power systems, control and computing.',
    'BUS':'Explore management, finance, marketing and entrepreneurship.',
    'DES':'Study visual communication, interaction, typography and design practice.',
    'COM':'Explore accounting, finance, business law and commerce.',
    'PSY':'Study psychological processes, research methods and applied psychology.',
    'HM':'Explore hotel operations, food production, guest services and tourism.',
}
rules = []
for line in (ROOT/'curriculum/study-guidance.txt').read_text(encoding='utf8').splitlines():
    if line and not line.startswith('#'):
        pattern, topics, preparation = line.rsplit('|', 2)
        rules.append((re.compile(pattern, re.I), topics.split('~'), preparation))

def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

def match_title(title):
    return re.sub(r'\s*\((mandatory non-graded course|only for specialization.*)\)\s*', '', title, flags=re.I)

programmes, courses, unmatched = [], [], set()
for pid, programme in source.items():
    max_sem = max(c['semester'] for c in programme['courses'])
    degree = {'CSE':'B.Tech · CSE','ECE':'B.Tech · ECE','ME':'B.Tech · Mechanical',
              'CIV':'B.Tech · Civil','EE':'B.Tech · Electrical & Computer',
              'BUS':'BBA · Management','DES':'B.Des · Design','COM':'B.Com · Commerce',
              'PSY':'B.A. · Psychology','HM':'BHM · Hospitality'}[pid]
    programmes.append(dict(id=pid,name=programme['name'],abbr=degree,
        description=DESCRIPTIONS[pid],semesters=max_sem))
    for index, item in enumerate(sorted(programme['courses'], key=lambda x:x['semester']), 1):
        title = item['title']
        code = item.get('code')
        title_hash = hashlib.sha256(title.encode()).hexdigest()[:8].upper()
        identifier = f'{pid}-{re.sub(r"[^A-Za-z0-9]", "-", code)}' if code else f'{pid}-S{item["semester"]}-{title_hash}'
        if any(c['id'] == identifier for c in courses):
            identifier += f'-S{item["semester"]}-{title_hash}'
        previous = [c for c in legacy if c['program']==pid]
        old = max(previous, key=lambda c:SequenceMatcher(None,norm(title),norm(c['title'])).ratio(), default=None)
        similarity = SequenceMatcher(None,norm(title),norm(old['title'])).ratio() if old else 0
        seed = int(hashlib.sha256((pid+title).encode()).hexdigest()[:8],16)
        replacement, replacement_detail = academic_images(pid, seed)
        original_image = old['image'] if similarity >= .94 else programme_images.get(
            programme['url'], f'assets/images/course-library/course-{seed%80+1:03}.webp')
        original_detail = old['detailImage'] if similarity >= .94 else f'assets/images/library/campus-{seed%103+1:03}.webp'
        image = original_image if original_image in CLASS_IMAGES else replacement
        detail = original_detail if original_detail in CLASS_IMAGES else replacement_detail
        sensitive = re.search(r'cyber|security|cryptograph|forensic|auditing', title, re.I)
        rule = next((r for r in rules if r[0].search(title)), None) if not sensitive else None
        if sensitive:
            topics = ['Refer to the department syllabus for course content']
            prep = 'Confirm formal entry requirements with the department'
            objective = 'Study the subject within the published programme curriculum.'
        elif rule:
            _, topics, prep = rule
            if re.search(r'practical|\blab\b|laboratory',title,re.I):
                topics = [f'Practical exercises in {t.lower()}' if i == 0 else t for i,t in enumerate(topics)]
            objective = f'Develop an understanding of {match_title(title).lower()} through {topics[0].lower()} and related applications.'
        else:
            unmatched.add(title)
            topics = [f'Foundations of {title}', 'Methods and terminology', 'Applied examples', 'Review of results']
            prep = 'Relevant preceding programme coursework'
            objective = f'Explore the foundations and applications of {title}.'
        if sensitive:
            outcomes = ['Consult the department for the published learning outcomes.']
        elif rule:
            outcomes = [f'Explain the principles of {topics[0].lower()}.',
                        f'Apply concepts of {topics[1].lower()} to course exercises.',
                        f'Interpret results involving {topics[2].lower()}.']
        else:
            outcomes = [f'Identify the terminology used in {title}.',
                        f'Apply course methods to examples in {title}.',
                        'Explain and evaluate the results of course work.']
        route = item.get('route','')
        kind = 'Elective' if route or item.get('group') else item['type']
        c = dict(id=identifier,title=title,short=title,program=pid,programName=programme['name'],
                 semester=item['semester'],credits=item.get('credits'),type=kind,
                 prerequisites=f'Formal prerequisites are not specified in the source listing. Recommended preparation includes {prep}.',
                 objective=objective,topics=topics,outcomes=outcomes,
                 assessment=(item.get('assessment') or 'Confirm assessment requirements in the teaching and evaluation scheme for your cohort')
                    .replace('; ', ', ').replace(': ', ' carries '),
                 image=image,detailImage=detail,source=programme['url'],
                 sourceCode=code, guidance='Editorial study guidance')
        official = ece_details.get(code) if pid == 'ECE' and code else None
        if official and SequenceMatcher(None,norm(title),norm(official['title'])).ratio() >= .80:
            c['prerequisites'] = official['prerequisites']
            c['publishedPrerequisite'] = True
            if len(official['units']) >= 3:
                c['topics'] = official['units']
                c['guidance'] = 'Topic headings and prerequisite from the GEU teaching scheme'
        if pid in SCHEME_URLS:
            c['schemeUrl'] = SCHEME_URLS[pid]
        if route:
            c['offering'] = route
        if item.get('group'):
            c['offering'] = item['group']
        if similarity >= .94 and old['semester'] == item['semester']:
            c['legacyId'] = old['id']
        courses.append(c)

for course in courses:
    if course.get('publishedPrerequisite'):
        if course['prerequisites'].count('(') > 1:
            continue
        preparation = re.split(r'\s*\(', course['prerequisites'], maxsplit=1)[0].strip()
    else:
        preparation = course['prerequisites'].split('Recommended preparation includes ', 1)[-1].rstrip('.')
    candidates = [c for c in courses if c['program']==course['program']
                  and c['semester'] < course['semester'] and norm(c['title']) == norm(preparation)]
    if candidates:
        course['prerequisiteId'] = max(candidates, key=lambda c:c['semester'])['id']

out = ROOT/'frontend/data.js'
out.write_text('// Generated by build_catalogue.py from curriculum/geu-sources.json.\n'
    + 'window.PROGRAMMES = ' + json.dumps(programmes,ensure_ascii=False,indent=2) + ';\n\n'
    + 'window.COURSES = ' + json.dumps(courses,ensure_ascii=False,indent=2) + ';\n',encoding='utf8')
print(f'Generated {len(courses)} courses across {len(programmes)} programmes. {len(unmatched)} titles need specific study guidance.')
if unmatched:
    print('\n'.join(sorted(unmatched)))
