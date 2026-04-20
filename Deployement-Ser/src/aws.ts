import { config } from "dotenv";
import { S3 } from "aws-sdk";
import fs from "fs";
import path from "path";

config({ path: path.resolve(__dirname, "../../.env") });

const bucket = process.env.S3_BUCKET ?? "vercel";

const s3Config: ConstructorParameters<typeof S3>[0] = {
    region: process.env.AWS_REGION ?? "us-east-1",
    signatureVersion: "v4",
};

if (process.env.AWS_ACCESS_KEY_ID) {
    s3Config.accessKeyId = process.env.AWS_ACCESS_KEY_ID;
}
if (process.env.AWS_SECRET_ACCESS_KEY) {
    s3Config.secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
}
if (process.env.AWS_ENDPOINT) {
    s3Config.endpoint = process.env.AWS_ENDPOINT;
    s3Config.s3ForcePathStyle = true;
}

const s3 = new S3(s3Config);

const MIME: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".map": "application/json",
};

function mimeForPath(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    return MIME[ext] ?? "application/octet-stream";
}

// output/asdasd
export async function downloadS3Folder(prefix: string) {
    const allFiles = await s3.listObjectsV2({
        Bucket: bucket,
        Prefix: prefix
    }).promise();
    
    // 
    const allPromises = allFiles.Contents?.map(async ({Key}) => {
        return new Promise(async (resolve) => {
            if (!Key) {
                resolve("");
                return;
            }
            const finalOutputPath = path.join(__dirname, Key);
            const outputFile = fs.createWriteStream(finalOutputPath);
            const dirName = path.dirname(finalOutputPath);
            if (!fs.existsSync(dirName)){
                fs.mkdirSync(dirName, { recursive: true });
            }
            s3.getObject({
                Bucket: bucket,
                Key
            }).createReadStream().pipe(outputFile).on("finish", () => {
                resolve("");
            })
        })
    }) || []
    console.log("awaiting");

    await Promise.all(allPromises?.filter(x => x !== undefined));
}

function getAllFiles(folderPath: string): string[] {
    let response: string[] = [];
    for (const file of fs.readdirSync(folderPath)) {
        const fullFilePath = path.join(folderPath, file);
        if (fs.statSync(fullFilePath).isDirectory()) {
            response = response.concat(getAllFiles(fullFilePath));
        } else {
            response.push(fullFilePath);
        }
    }
    return response;
}

export async function copyFinalDist(id: string) {
    const distRoot = path.join(__dirname, "output", id, "dist");
    if (!fs.existsSync(distRoot)) {
        console.error("copyFinalDist: no dist at", distRoot);
        return;
    }
    const files = getAllFiles(distRoot);
    for (const file of files) {
        const rel = path.relative(distRoot, file);
        const Key = path.join("dist", id, rel).split(path.sep).join("/");
        await s3
            .upload({
                Bucket: bucket,
                Key,
                Body: fs.readFileSync(file),
                ContentType: mimeForPath(file),
            })
            .promise();
    }
}