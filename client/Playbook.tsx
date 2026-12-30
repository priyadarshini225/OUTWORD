import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, ChevronRight, Crown, UserRound, Zap } from "lucide-react";
import "./playbook.css";

function Chapter({
  id,
  label,
  title,
  children,
  description,
}: {
  id: string;
  label: string;
  title: ReactNode;
  children: ReactNode;
  description: string;
}) {
  const reduced = useReducedMotion();
  return (
    <section id={id} aria-labelledby={id + "-title"}>
      <motion.div
        className="chapter"
        initial={reduced ? false : { y: 20, opacity: 0.72 }}
        whileInView={{ y: 0, opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <div className="lesson">
          <p className="chapter-label">{label}</p>
          <h2 id={id + "-title"}>{title}</h2>
          <p>{description}</p>
        </div>
        {children}
      </motion.div>
    </section>
  );
}

function PatternDemo() {
  const [answer, setAnswer] = useState("");
  return (
    <div className="pattern-demo">
      <div className="demo-tiles" aria-live="polite" aria-atomic="true">
        <span className="sr-only">{answer || "Blank, A, blank, E"}</span>
        {Array.from(answer || "_A_E", (letter, index) => (
          <span
            aria-hidden="true"
            key={index}
            className={
              index % 2
                ? "fixed-letter"
                : letter === "_"
                  ? "open-letter"
                  : "found-letter"
            }
          >
            <b key={letter}>{letter}</b>
          </span>
        ))}
      </div>
      <p>Try an answer</p>
      <div className="answer-options">
        {["GAME", "CAKE", "MAZE"].map((word) => (
          <button
            type="button"
            key={word}
            aria-pressed={answer === word}
            onClick={() => setAnswer(answer === word ? "" : word)}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}

function ScoreDemo() {
  return (
    <div className="score-demo">
      {[
        { word: "MAZE", found: "Only you", points: 100 },
        { word: "CAKE", found: "You + 1 rival", points: 50 },
      ].map(({ word, found, points }) => (
        <div key={word} className="score-lane">
          <div>
            <b>{word}</b>
            <span>{found}</span>
            <strong>
              +{points} <small>pts</small>
            </strong>
          </div>
          <div className="score-meter" aria-hidden="true">
            <i style={{ width: points + "%" }} />
          </div>
        </div>
      ))}
      <div className="score-total">
        <Zap size={19} fill="currentColor" />
        Your total <b>150 pts</b>
      </div>
    </div>
  );
}

function Bracket() {
  return (
    <figure
      className="bracket-demo"
      aria-label="12 players in three groups of four. Three winners enter the final and one becomes champion."
    >
      <div aria-hidden="true">
        <div className="qualifiers">
          {["A", "B", "C"].map((group) => (
            <div key={group}>
              <b>{group}</b>
              {[1, 2, 3, 4].map((n) => (
                <UserRound key={n} fill="currentColor" />
              ))}
            </div>
          ))}
        </div>
        <svg viewBox="0 0 60 120" preserveAspectRatio="none">
          <path
            d="M0 12H18L42 60H60M0 60H42L18 108H0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <div className="finalists">
          {["A", "B", "C"].map((group) => (
            <b key={group}>{group}</b>
          ))}
        </div>
        <ChevronRight className="advance" />
        <img src="/cup.svg" alt="" loading="lazy" width="540" height="320" />
      </div>
      <figcaption>
        <span>12 players</span>
        <span>3 finalists</span>
        <span>
          <Crown size={15} /> Champion
        </span>
      </figcaption>
    </figure>
  );
}

export function Playbook() {
  return (
    <>
      <div className="playbook">
        <Chapter
          id="learn"
          label="01 / How to play"
          title={
            <>
              Fill the <em>blanks</em>
            </>
          }
          description="Keep the lit letters in place. Find as many matching words as you can before time runs out. Each answer counts once."
        >
          <PatternDemo />
        </Chapter>
        <Chapter
          id="scoring"
          label="02 / Scoring system"
          title={
            <>
              Find what <br />
              others <em>miss</em>
            </>
          }
          description="Each word is worth 100 points. Find it alone and keep them all. If a rival in your group finds it too, you split the points equally."
        >
          <ScoreDemo />
        </Chapter>
        <Chapter
          id="tournament"
          label="03 / Tournament"
          title={
            <>
              Win your <em>group</em>
            </>
          }
          description="Compete in groups of up to five. Lead your group across all rounds to qualify. Scores reset each stage. Win the final to take the crown."
        >
          <Bracket />
        </Chapter>
      </div>
      <footer className="game-footer">
        <a href="#top" className="brand flex items-center gap-2">
          <img src="/bolt.svg" alt="" width="36" />
          OUTWORD
        </a>
        <nav aria-label="Game navigation">
          <a href="#learn">How to play</a>
          <a href="#scoring">Scoring</a>
          <a href="#tournament">Tournament</a>
        </nav>
        <a href="#top">
          Back to top <ArrowUp size={17} />
        </a>
      </footer>
    </>
  );
}
