import { S3 } from "aws-sdk";
import fs from "fs";
import path from "path";

const s3 = new S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    endpoint: process.env.AWS_ENDPOINT
})

// output/asdasd
export async function downloadS3Folder(prefix: string) {
    const allFiles = await s3.listObjectsV2({
        Bucket: "vercel",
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
                Bucket: "vercel",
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
                Bucket: "vercel",
                Key,
                Body: fs.readFileSync(file),
            })
            .promise();
    }
}