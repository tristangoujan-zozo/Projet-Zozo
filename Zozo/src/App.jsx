import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Pencil, Undo2 } from 'lucide-react';
import Lettre from './Lettre/Lettre';
import secretPhoto from './assets/nous.JPEG';
import trollphoto from './assets/zozo.JPG';
import normanPhoto from './assets/norman.JPG';
import './App.css';

const LEVELS = [
  {
    name: 'Débutant',
    puzzle: [
      '700020900',
      '900050806',
      '026903054',
      '038149567',
      '060230000',
      '109067200',
      '471600390',
      '092001005',
      '000302001',
    ].join('').split('').map(Number),
    solution: [
      '754826913',
      '913754826',
      '826913754',
      '238149567',
      '567238149',
      '149567238',
      '471685392',
      '392471685',
      '685392471',
    ].join('').split('').map(Number),
  },
  {
    name: 'Intermédiaire',
    puzzle: [
      '000000910',
      '004009206',
      '000670850',
      '070200008',
      '000801060',
      '010060040',
      '800006020',
      '247580090',
      '960020005',
    ].join('').split('').map(Number),
    solution: [
      '726458913',
      '584319276',
      '193672854',
      '679245138',
      '452831769',
      '318967542',
      '835196427',
      '247583691',
      '961724385',
    ].join('').split('').map(Number),
  },
  {
    name: 'Expert',
    puzzle: [
      '016000900',
      '502000006',
      '040010000',
      '700003000',
      '005020400',
      '080000020',
      '200830050',
      '050004801',
      '001000000',
    ].join('').split('').map(Number),
    solution: [
      '316572948',
      '572948316',
      '948316572',
      '729483165',
      '165729483',
      '483165729',
      '294831657',
      '657294831',
      '831657294',
    ].join('').split('').map(Number),
  },
];

const GALLERY_IMAGES = Object.entries(import.meta.glob('./assets/Galerie/*', {
  eager: true,
  query: '?url',
  import: 'default',
})).sort(([pathA], [pathB]) => pathA.localeCompare(pathB));

const BONUS_IMAGES = Object.entries(import.meta.glob('./assets/SecretGalerie/*', {
  eager: true,
  query: '?url',
  import: 'default',
})).sort(([pathA], [pathB]) => pathA.localeCompare(pathB));

function getConflicts(values) {
  const conflicts = new Set();

  function markDuplicates(indices) {
    const seen = new Map();
    indices.forEach((index) => {
      const value = values[index];
      if (value === 0) return;
      if (seen.has(value)) {
        conflicts.add(index);
        conflicts.add(seen.get(value));
      } else {
        seen.set(value, index);
      }
    });
  }

  for (let group = 0; group < 9; group += 1) {
    markDuplicates(Array.from({ length: 9 }, (_, cell) => group * 9 + cell));
    markDuplicates(Array.from({ length: 9 }, (_, cell) => cell * 9 + group));
  }

  for (let boxRow = 0; boxRow < 3; boxRow += 1) {
    for (let boxColumn = 0; boxColumn < 3; boxColumn += 1) {
      const box = [];
      for (let row = 0; row < 3; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          box.push((boxRow * 3 + row) * 9 + boxColumn * 3 + column);
        }
      }
      markDuplicates(box);
    }
  }

  return conflicts;
}

function createEmptyNotes() {
  return Array.from({ length: 81 }, () => new Set());
}

function cloneNotes(notes) {
  return notes.map((cellNotes) => new Set(cellNotes));
}

function SudokuBoard({ values, solution, notes, clues, selectedCell, onSelectCell, conflicts }) {
  const selectedValue = selectedCell === null ? 0 : values[selectedCell];
  const selectedRow = selectedCell === null ? -1 : Math.floor(selectedCell / 9);
  const selectedColumn = selectedCell === null ? -1 : selectedCell % 9;

  return (
    <div className="sudoku-grid" role="grid" aria-label="Grille de sudoku">
      {values.map((value, index) => {
        const row = Math.floor(index / 9);
        const column = index % 9;
        const cellNotes = notes[index];
        const isSelected = index === selectedCell;
        const isIncorrect = value !== 0 && value !== solution[index];
        const isRelated = selectedCell !== null
          && (row === selectedRow
            || column === selectedColumn
            || (Math.floor(row / 3) === Math.floor(selectedRow / 3)
              && Math.floor(column / 3) === Math.floor(selectedColumn / 3)));
        const isMatching = value !== 0 && value === selectedValue;
        const classNames = [
          'sudoku-cell',
          clues.has(index) ? 'is-clue' : '',
          isSelected ? 'is-selected' : '',
          isRelated ? 'is-related' : '',
          isMatching ? 'is-matching' : '',
          conflicts.has(index) ? 'has-conflict' : '',
          isIncorrect ? 'is-incorrect' : '',
          column === 2 || column === 5 ? 'box-right' : '',
          row === 2 || row === 5 ? 'box-bottom' : '',
        ].filter(Boolean).join(' ');

        return (
          <button
            className={classNames}
            type="button"
            role="gridcell"
            key={index}
            aria-label={`Ligne ${row + 1}, colonne ${column + 1}${value
              ? `, ${value}`
              : cellNotes.size > 0 ? `, notes ${Array.from(cellNotes).join(', ')}` : ', vide'}`}
            aria-selected={isSelected}
            onClick={() => onSelectCell(index)}
          >
            {value || (cellNotes.size > 0 && (
              <span className="cell-notes" aria-hidden="true">
                {Array.from({ length: 9 }, (_, noteIndex) => {
                  const note = noteIndex + 1;
                  return (
                    <span className={cellNotes.has(note) ? 'has-note' : ''} key={note}>
                      {cellNotes.has(note) ? note : ''}
                    </span>
                  );
                })}
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}

const MemoizedSudokuBoard = memo(SudokuBoard);

function NumberPad({
  onEnterNumber,
  onErase,
  onUndo,
  canUndo,
  isNoteMode,
  onToggleNoteMode,
}) {
  return (
    <div className="number-pad" role="group" aria-label="Pavé numérique">
      {Array.from({ length: 9 }, (_, index) => index + 1).map((number) => (
        <button
          className="number-button"
          type="button"
          key={number}
          onClick={() => onEnterNumber(number)}
          aria-label={`Insérer ${number}`}
        >
          {number}
        </button>
      ))}
      <button
        className="number-button pad-action-button erase-button"
        type="button"
        onClick={onErase}
        aria-label="Effacer la case sélectionnée"
      >
        <Eraser size={14} aria-hidden="true" />
        Effacer
      </button>
      <button
        className="number-button pad-action-button"
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        title="Annuler la dernière action (Ctrl+Z)"
      >
        <Undo2 size={14} aria-hidden="true" />
        Annuler
      </button>
      <button
        className={`number-button pad-action-button${isNoteMode ? ' is-active' : ''}`}
        type="button"
        onClick={onToggleNoteMode}
        aria-pressed={isNoteMode}
      >
        <Pencil size={14} aria-hidden="true" />
        Notes
      </button>
    </div>
  );
}

function SecretPage({ unlockedLevels, onReturn, onOpenRealSecret }) {
  const isComplete = unlockedLevels === LEVELS.length;

  return (
    <section className="secret-page" aria-labelledby="secret-title">
      <header className="secret-header">
        <button className="text-button" type="button" onClick={onReturn}>
          Retour au Sudoku
        </button>
      </header>
      <div className="secret-content">
        <p className="secret-description">
          Chaque niveau terminé révèle une partie de la photo.
        </p>
        <div className="secret-photo">
          <img src={trollphoto} alt="Une photo souvenir à découvrir" decoding="async" />
          {LEVELS.map((level, index) => (
            <div
              className={`secret-cover${index < unlockedLevels ? ' is-revealed' : ''}`}
              key={level.name}
              aria-hidden="true"
              style={{ top: `${(index / LEVELS.length) * 100}%` }}
            />
          ))}
        </div>
        <p className="secret-progress" aria-live="polite">
          {unlockedLevels} niveau{unlockedLevels > 1 ? 'x' : ''} terminé{unlockedLevels > 1 ? 's' : ''}
          {' '}sur {LEVELS.length}
        </p>
        {isComplete ? (
          <>
            <p className="secret-message">
              Wooohooo bravo ! 💚
            </p>
            <p>
              Solide, jte propose de passer a la suite maintenant
            </p>
            <button
              className="check-button top-secret-button"
              type="button"
              onClick={onOpenRealSecret}
            >
              Voir la photo secrète <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <p className="secret-hint">Suite au prochain niveau</p>
        )}
      </div>
    </section>
  );
}

function TopSecretPage({ onReturn, onOpenGallery, onOpenBonus }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <section className="secret-page" aria-labelledby="top-secret-title">
      <header className="secret-header">
        <button className="text-button" type="button" onClick={onReturn}>
          Retour à la photo
        </button>
      </header>
      <div className="secret-content top-secret-content">
        <h1 id="top-secret-title">Top secret 🤫</h1>
        <img
          className="top-secret-photo"
          src={secretPhoto}
          alt="Photo souvenir de Zozo"
          decoding="async"
        />
        <Lettre />
        <button
          className="check-button top-secret-button"
          type="button"
          onClick={onOpenGallery}
        >
          Ouvrir la galerie photo <span aria-hidden="true">→</span>
        </button>
      </div>
      <button
        className="bonus-button"
        type="button"
        aria-label="Ouvrir la page bonus"
        title="Bonus"
        onClick={onOpenBonus}
      >
        ✦
      </button>
    </section>
  );
}

function ScratchCard({ image, index }) {
  const canvasRef = useRef(null);
  const contextRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const isRevealedRef = useRef(false);
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.parentElement;
    const context = canvas?.getContext('2d');

    if (!canvas || !surface || !context) {
      throw new Error('Impossible d’initialiser la carte à gratter.');
    }

    contextRef.current = context;

    function drawCover() {
      if (isRevealedRef.current) return;

      const { width, height } = surface.getBoundingClientRect();
      if (!width || !height) return;

      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#b9bcb9';
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#626a64';
      context.font = '600 13px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('GRATTE POUR DÉCOUVRIR', width / 2, height / 2);
    }

    drawCover();
    const resizeObserver = new ResizeObserver(drawCover);
    resizeObserver.observe(surface);
    return () => resizeObserver.disconnect();
  }, []);

  function revealPhoto() {
    if (isRevealedRef.current) return;
    isRevealedRef.current = true;
    setIsRevealed(true);
  }

  function getPoint(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function startScratching(event) {
    if (isRevealed) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawingRef.current = true;
    const point = getPoint(event);
    lastPointRef.current = point;
    const context = contextRef.current;
    context.globalCompositeOperation = 'destination-out';
    context.lineWidth = 42;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(point.x + 0.1, point.y + 0.1);
    context.stroke();
  }

  function scratch(event) {
    if (!isDrawingRef.current || isRevealed) return;
    const point = getPoint(event);
    const previousPoint = lastPointRef.current;
    const context = contextRef.current;
    context.globalCompositeOperation = 'destination-out';
    context.lineWidth = 42;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(previousPoint.x, previousPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPointRef.current = point;
  }

  function checkScratchProgress() {
    isDrawingRef.current = false;
    if (isRevealed) return;

    const canvas = canvasRef.current;
    const context = contextRef.current;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const sampleStep = 12;
    let transparentPixels = 0;
    let totalPixels = 0;

    for (let y = 0; y < canvas.height; y += sampleStep) {
      for (let x = 0; x < canvas.width; x += sampleStep) {
        const alphaIndex = (y * canvas.width + x) * 4 + 3;
        if (pixels[alphaIndex] < 128) transparentPixels += 1;
        totalPixels += 1;
      }
    }

    if (transparentPixels / totalPixels >= 0.42) revealPhoto();
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      revealPhoto();
    }
  }

  return (
    <figure className="gallery-item scratch-item">
      <div className="scratch-image-wrap">
        <img
          className="gallery-image"
          src={image}
          alt={`Photo secrète ${index + 1}`}
          loading="lazy"
          decoding="async"
        />
        <canvas
          ref={canvasRef}
          className={`scratch-canvas${isRevealed ? ' is-scratched' : ''}`}
          role="button"
          tabIndex={isRevealed ? -1 : 0}
          aria-label={`Gratter pour découvrir la photo ${index + 1}`}
          aria-pressed={isRevealed}
          onKeyDown={handleKeyDown}
          onPointerDown={startScratching}
          onPointerMove={scratch}
          onPointerUp={checkScratchProgress}
          onPointerCancel={checkScratchProgress}
        />
      </div>
    </figure>
  );
}

function BonusPage({ onReturn }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <section className="secret-page" aria-labelledby="bonus-title">
      <header className="secret-header">
        <button className="text-button" type="button" onClick={onReturn}>
          Retour au top secret
        </button>
      </header>
      <div className="secret-content gallery-content">
        <h1 id="bonus-title">Petit bonus </h1>
        <p className="secret-description">Gratte chaque carte pour découvrir les photos.</p>
        <div className="photo-gallery scratch-gallery">
          {BONUS_IMAGES.map(([path, image], index) => (
            <ScratchCard key={path} image={image} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PhotoGalleryPage({ onReturn }) {
  return (
    <section className="secret-page gallery-page" aria-labelledby="gallery-title">
      <header className="secret-header">
        <button className="text-button" type="button" onClick={onReturn}>
          Retour au top secret
        </button>
      </header>
      <div className="secret-content gallery-content">
        <h1 id="gallery-title">Galerie</h1>
        <div className="photo-gallery">
          {GALLERY_IMAGES.map(([path, image], index) => (
            <figure className="gallery-item" key={path}>
              <img
                className="gallery-image"
                src={image}
                alt={`Photo souvenir ${index + 1}`}
                loading="lazy"
                decoding="async"
              />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function RealSecretPage({ onReturn, onContinue, coverLevel, setCoverLevel }) {
  return (
    <section className="secret-page" aria-labelledby="real-secret-title">
      <header className="secret-header">
        <button className="text-button" type="button" onClick={onReturn}>
          Retour au secret
        </button>
      </header>
      <div className="secret-content top-secret-content">
        <h1 id="real-secret-title">Le vrai secret 💚</h1>
        <p className="secret-hint" aria-live="polite">
          {coverLevel === 0
            ? 'Ewwwwwww 🤮🤮'
            : 'Appuie sur la photo pour la dévoiler petit à petit.'}
        </p>
        <button
          className="real-secret-photo"
          type="button"
          aria-label={coverLevel === 0
            ? 'Photo secrète entièrement dévoilée'
            : 'Révéler un peu plus la photo secrète'}
          disabled={coverLevel === 0}
          onClick={() => setCoverLevel((level) => Math.max(0, level - 1))}
        >
          <img src={normanPhoto} alt="La photo secrète de Norman" decoding="async" />
          <div
            className="gray-photo-cover"
            aria-hidden="true"
            style={{ opacity: coverLevel / 20 }}
          />
        </button>
        {coverLevel === 0 && (
          <p className="secret-message">
            I'm so fucking sorry 🙏🙏😭😭
          </p>
        )}
        {coverLevel === 0 && (
          <p >
            Nan jsuis vilain pardon 
          </p>
        )}

        {coverLevel === 0 && (
          <p >
           Tiens en vrai de vrai le vrai secret de la mort qui tue
          </p>
        )}
        {coverLevel === 0 && (
          <button
            className="check-button top-secret-button"
            type="button"
            onClick={onContinue}
          >
            Découvrir le dernier secret <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </section>
  );
}

export default function App() {
  const [currentLevel, setCurrentLevel] = useState(0);
  const [values, setValues] = useState(() => LEVELS[0].puzzle.slice());
  const [notes, setNotes] = useState(createEmptyNotes);
  const [selectedCell, setSelectedCell] = useState(null);
  const [isNoteMode, setIsNoteMode] = useState(false);
  const [history, setHistory] = useState([]);
  const [message, setMessage] = useState('');
  const [unlockedLevels, setUnlockedLevels] = useState(0);
  const [isSecretPage, setIsSecretPage] = useState(false);
  const [isTopSecretPage, setIsTopSecretPage] = useState(false);
  const [isRealSecretPage, setIsRealSecretPage] = useState(false);
  const [isGalleryPage, setIsGalleryPage] = useState(false);
  const [isBonusPage, setIsBonusPage] = useState(false);
  const [coverLevel, setCoverLevel] = useState(20);
  const level = LEVELS[currentLevel];
  const clues = useMemo(() => new Set(level.puzzle.flatMap((value, index) => (
    value === 0 ? [] : [index]
  ))), [level]);
  const conflicts = useMemo(() => getConflicts(values), [values]);
  const filledCount = useMemo(
    () => values.reduce((count, value) => count + (value !== 0 ? 1 : 0), 0),
    [values],
  );
  const isSolved = useMemo(
    () => values.every((value, index) => value === level.solution[index]),
    [level, values],
  );

  if (isBonusPage) {
    return (
      <main className="app-shell">
        <BonusPage
          onReturn={() => {
            setIsBonusPage(false);
            setIsTopSecretPage(true);
          }}
        />
      </main>
    );
  }

  if (isGalleryPage) {
    return (
      <main className="app-shell">
        <PhotoGalleryPage onReturn={() => setIsGalleryPage(false)} />
      </main>
    );
  }

  if (isRealSecretPage) {
    return (
      <main className="app-shell">
        <RealSecretPage
          onReturn={() => setIsRealSecretPage(false)}
          onContinue={() => {
            setIsRealSecretPage(false);
            setIsTopSecretPage(true);
          }}
          coverLevel={coverLevel}
          setCoverLevel={setCoverLevel}
        />
      </main>
    );
  }

  if (isTopSecretPage) {
    return (
      <main className="app-shell">
        <TopSecretPage
          onReturn={() => {
            setIsTopSecretPage(false);
            setIsRealSecretPage(true);
          }}
          onOpenGallery={() => setIsGalleryPage(true)}
          onOpenBonus={() => {
            setIsTopSecretPage(false);
            setIsBonusPage(true);
          }}
        />
      </main>
    );
  }

  if (isSecretPage) {
    return (
      <main className="app-shell">
        <SecretPage
          unlockedLevels={unlockedLevels}
          onReturn={() => setIsSecretPage(false)}
          onOpenRealSecret={() => setIsRealSecretPage(true)}
        />
      </main>
    );
  }

  function saveHistory() {
    setHistory((entries) => [...entries, {
      values: values.slice(),
      notes: cloneNotes(notes),
      selectedCell,
    }]);
  }

  function undoLastAction() {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setValues(previous.values);
    setNotes(cloneNotes(previous.notes));
    setSelectedCell(previous.selectedCell);
    setHistory((entries) => entries.slice(0, -1));
    setMessage('');
  }

  function updateSelectedCell(value) {
    if (selectedCell === null || clues.has(selectedCell)) return;

    if (isNoteMode) {
      if (values[selectedCell] !== 0) return;
      const nextNotes = cloneNotes(notes);
      if (value === 0) {
        if (nextNotes[selectedCell].size === 0) return;
        nextNotes[selectedCell].clear();
      } else if (nextNotes[selectedCell].has(value)) {
        nextNotes[selectedCell].delete(value);
      } else {
        nextNotes[selectedCell].add(value);
      }
      saveHistory();
      setNotes(nextNotes);
      setMessage('');
      return;
    }

    const notesChanged = notes[selectedCell].size > 0;
    if (values[selectedCell] === value && !notesChanged) return;
    saveHistory();
    setValues((currentValues) => currentValues.map((currentValue, index) => (
      index === selectedCell ? value : currentValue
    )));
    if (notesChanged) {
      setNotes((currentNotes) => currentNotes.map((cellNotes, index) => (
        index === selectedCell ? new Set() : cellNotes
      )));
    }
    setMessage('');
  }

  function handleKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undoLastAction();
    } else if (/^[1-9]$/.test(event.key)) {
      event.preventDefault();
      updateSelectedCell(Number(event.key));
    } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
      event.preventDefault();
      updateSelectedCell(0);
    } else if (event.key.startsWith('Arrow') && selectedCell !== null) {
      event.preventDefault();
      const row = Math.floor(selectedCell / 9);
      const column = selectedCell % 9;
      const nextRow = row + (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0);
      const nextColumn = column + (event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0);
      if (nextRow >= 0 && nextRow < 9 && nextColumn >= 0 && nextColumn < 9) {
        setSelectedCell(nextRow * 9 + nextColumn);
      }
    }
  }

  function resetLevel() {
    saveHistory();
    setValues(level.puzzle.slice());
    setNotes(createEmptyNotes());
    setSelectedCell(null);
    setMessage('');
  }

  function fillLevelForDevelopment() {
    saveHistory();
    setValues(level.solution.slice());
    setNotes(createEmptyNotes());
    setMessage('');
  }

  function checkGame() {
    if (!isSolved) {
      setMessage('La grille est pas encore correcte. Finis moi ca !');
    }
  }

  function goToNextLevel() {
    const nextLevel = currentLevel + 1;
    setUnlockedLevels((completed) => Math.max(completed, nextLevel));
    setCurrentLevel(nextLevel);
    setValues(LEVELS[nextLevel].puzzle.slice());
    setNotes(createEmptyNotes());
    setHistory([]);
    setIsNoteMode(false);
    setSelectedCell(null);
    setMessage('');
  }

  return (
    <main className="app-shell" onKeyDown={handleKeyDown} tabIndex={0}>
      <section className="game-layout" aria-labelledby="game-title">
        <div className="game-intro">
          <p className="eyebrow">NIVEAU {currentLevel + 1} / {LEVELS.length} · {level.name}</p>
          <h1 id="game-title">Projet Zozo</h1>
          <button
            className="text-button secret-entry-button"
            type="button"
            onClick={() => setIsSecretPage(true)}
          >
            Voir le secret
          </button>
        </div>

        <div className="game-content">
          <section className="board-panel" aria-label={`Sudoku niveau ${currentLevel + 1}, ${level.name}`}>
            <div className="board-meta">
              <div>
                <strong>{filledCount}<span> / 81 cases</span></strong>
              </div>
              <button className="text-button" type="button" onClick={resetLevel}>Recommencer</button>
            </div>
            <MemoizedSudokuBoard
              values={values}
              solution={level.solution}
              notes={notes}
              clues={clues}
              selectedCell={selectedCell}
              onSelectCell={setSelectedCell}
              conflicts={conflicts}
            />
          </section>

          <aside className="side-panel" aria-label="Commandes du sudoku">
            {isNoteMode && (
              <p className="notes-hint" role="status">
                Choisis une case vide, puis les chiffres à noter.
              </p>
            )}
            <NumberPad
              onEnterNumber={updateSelectedCell}
              onErase={() => updateSelectedCell(0)}
              onUndo={undoLastAction}
              canUndo={history.length > 0}
              isNoteMode={isNoteMode}
              onToggleNoteMode={() => setIsNoteMode((active) => !active)}
            />
            {message && <p className="feedback" role="status">{message}</p>}
            <button className="check-button" type="button" onClick={checkGame}>
              Vérifier la grille <span aria-hidden="true">→</span>
            </button>
            <button className="dev-button" type="button" onClick={fillLevelForDevelopment}>
              Boutton de triche (clique pas)
            </button>
          </aside>
        </div>
      </section>

      {isSolved && (
        <div className="modal-backdrop">
          <section
            className="congrats-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="congrats-title"
          >
            <p className="eyebrow">NIVEAU {currentLevel + 1} RÉUSSI</p>
            <h2 id="congrats-title">Bravo !</h2>
            <button
              className="check-button next-level-button"
              type="button"
              onClick={currentLevel < LEVELS.length - 1
                ? goToNextLevel
                : () => {
                  setUnlockedLevels(LEVELS.length);
                  setIsSecretPage(true);
                }}
            >
              {currentLevel < LEVELS.length - 1 ? 'Niveau suivant' : 'Découvrir le secret'}
              <span aria-hidden="true">→</span>
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
