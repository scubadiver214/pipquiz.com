import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import InfoPage from "../../_components/InfoPage";
import { formatPostDate, posts } from "../posts";
import styles from "../blog.module.css";

type Props = { params: Promise<{ slug: string }> };

function findPost(slug: string) {
  return posts.find(post => post.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  return { title: `${post.title} · PipQuiz Blog`, description: post.summary };
}

export default async function BlogPostPage({ params }: Props) {
  const post = findPost((await params).slug);
  return (
    <InfoPage>
      <Link href="/blog">← All blog posts</Link>
      <p className={styles.date}><time dateTime={post.date}>{formatPostDate(post.date)}</time></p>
      <h1>{post.title}</h1>
      {post.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      <p><Link href={post.href}>{post.linkLabel}</Link></p>
    </InfoPage>
  );
}
