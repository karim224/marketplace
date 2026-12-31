import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

/** Private object storage. Files are only ever served through /api/files, which checks permissions. */
const bucket = process.env.S3_BUCKET;
const s3 = bucket ? new S3Client({ region: process.env.S3_REGION || "auto", endpoint: process.env.S3_ENDPOINT || undefined, forcePathStyle: !!process.env.S3_ENDPOINT }) : null;
const local = (key: string) => path.join(process.env.UPLOAD_DIR || "storage", key); // keys are server-generated

export async function putObject(key: string, body: Buffer, type: string) {
  if (s3) return void (await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: type })));
  await mkdir(path.dirname(local(key)), { recursive: true });
  await writeFile(local(key), body);
}
export async function getObject(key: string): Promise<Buffer> {
  if (s3) return Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }))).Body!.transformToByteArray());
  return readFile(local(key));
}
export async function deleteObject(key: string) {
  if (s3) return void (await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })));
  await rm(local(key), { force: true });
}
