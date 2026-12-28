import styles from './ShowMore.module.css';

interface Props {
  /** How many more rows the next tap reveals. */
  step: number;
  left: number;
  onClick: () => void;
}

/** Footer button of a long grouped list that reveals rows a chunk at a time. */
export function ShowMore({ step, left, onClick }: Props) {
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      Show {Math.min(step, left)} more
      <span className={styles.left}>{left.toLocaleString()} left</span>
    </button>
  );
}
