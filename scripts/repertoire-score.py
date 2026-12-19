"""Read the unfolded lead part once for each staff used by a lesson."""
import json
import sys
import xml.etree.ElementTree as ET
from fractions import Fraction


KINDS = {
    'major': '', 'minor': 'm', 'dominant': '7', 'major-seventh': 'maj7',
    'minor-seventh': 'm7', 'half-diminished': 'm7b5', 'diminished-seventh': 'dim7',
    'diminished': 'dim', 'major-sixth': '6', 'minor-sixth': 'm6',
    'dominant-ninth': '9', 'major-ninth': 'maj9', 'minor-ninth': 'm9',
    'suspended-fourth': 'sus4', 'suspended-second': 'sus2',
}


def accidental(alter):
    value = int(alter)
    return '#' * value + 'b' * -value


def harmony(element):
    root = element.findtext('root/root-step')
    kind = element.find('kind')
    if not root or kind is None:
        raise ValueError('Missing harmony root or kind')
    text = kind.get('text')
    if text is None:
        text = KINDS.get(kind.text)
        if text is None or element.find('degree') is not None:
            raise ValueError('Add the printed chord suffix to kind text')
    symbol = root + accidental(element.findtext('root/root-alter', '0')) + text
    bass = element.findtext('bass/bass-step')
    if bass:
        symbol += '/' + bass + accidental(element.findtext('bass/bass-alter', '0'))
    return symbol


def read_score(xml):
    # The player uses the first part. Require explicit score time, even in a reply gap.
    doc = ET.fromstring(xml)
    for element in doc.iter():
        element.tag = element.tag.rsplit('}', 1)[-1]
    result = []
    divisions, length, previous = 1, Fraction(4), None
    for bar in doc.find('part').findall('measure'):
        cursor = end = Fraction(0)
        changes, notes = [], []
        rests = Fraction(0)
        for event in bar:
            if event.tag == 'attributes':
                divisions = int(event.findtext('divisions', divisions))
                if event.find('time') is not None:
                    length = Fraction(4 * int(event.findtext('time/beats')), int(event.findtext('time/beat-type')))
            elif event.tag == 'harmony':
                changes.append((cursor + Fraction(int(event.findtext('offset', '0')), divisions), harmony(event)))
            elif event.tag in ('note', 'backup', 'forward') and event.find('grace') is None:
                duration = Fraction(int(event.findtext('duration')), divisions)
                if duration <= 0:
                    raise ValueError('Invalid duration')
                if event.tag == 'note':
                    if event.find('chord') is not None:
                        raise ValueError('Use a single lead voice for the study')
                    if event.find('rest') is not None:
                        rests += duration
                    else:
                        pitch = event.find('pitch')
                        tied = event.find('tie[@type="stop"]') is not None
                        step = pitch.findtext('step')
                        if not step or len(step) != 1 or step not in 'ABCDEFG':
                            raise ValueError('Missing note pitch')
                        marks = sorted(mark.tag for mark in event.findall('notations/articulations/*'))
                        notes.append(dict(onset=str(cursor), duration=str(duration), step=step,
                                          alter=pitch.findtext('alter', '0'), octave=int(pitch.findtext('octave')),
                                          marks=marks, tied=tied))
                cursor += -duration if event.tag == 'backup' else duration
                end = max(end, cursor)
        if previous and (not changes or changes[0][0] > 0):
            changes.insert(0, (Fraction(0), previous))
        if changes:
            previous = changes[-1][1]
        regular = all(at == length * i / len(changes) for i, (at, _) in enumerate(changes))
        result.append(dict(number=int(bar.get('number')), full=end == length, beats=float(length),
                           changes=' '.join(chord for _, chord in changes) if regular else None,
                           notes=notes, silent=not notes and rests == length))
    return result


if __name__ == '__main__':
    scores = {}
    for file, xml in json.load(sys.stdin).items():
        try:
            scores[file] = read_score(xml)
        except (ET.ParseError, AttributeError, ValueError, TypeError, ZeroDivisionError) as error:
            scores[file] = {'error': str(error)}
    json.dump(scores, sys.stdout)
