import type { Metadata } from "next";
import Link from "next/link";
import { Pip } from "@/features/bonus/Pip";
import { posts, formatPostDate } from "./posts";
import styles from "./blog.module.css";

export const metadata: Metadata = {
  title: "The PipQuiz Blog",
  description: "Follow the story of PipQuiz through updates to the games, family accounts, and parent tools.",
};

export default function BlogPage() {
  return (
    <div className={styles.blog}>
      <header className={styles.intro}>
        <div>
          <h1>The PipQuiz Blog</h1>
          <p>See how the games and the tools families use alongside them have grown.</p>
        </div>
        <Pip size={96} />
      </header>
      <ol className={styles.entries} aria-label="Posts, newest first">
        {posts.map(post => (
          <li key={post.slug}>
            <article>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              <h2><Link href={`/blog/${post.slug}`}>{post.title}</Link></h2>
              <p>{post.summary}</p>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}
