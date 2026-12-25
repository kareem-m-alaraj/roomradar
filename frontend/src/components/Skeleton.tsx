import styles from "./Skeleton.module.css";

type SkeletonProps = {
  width?: string;
  height?: string;
};

// A grey placeholder with the size of the content that is still loading
export default function Skeleton({ width = "100%", height = "1rem" }: SkeletonProps) {
  return <span className={styles.skeleton} style={{ width, height }} aria-hidden="true" />;
}
