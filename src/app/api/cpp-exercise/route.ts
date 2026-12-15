import { cppLabs, gradeCpp } from "../../../content/cpp-labs";
import { body, endpoint, identifier, InputError, json, str } from "../../../server/http";
import { runCpp } from "../../../server/runtime/runner";

export const runtime = "nodejs";
let grading = false;

export const GET = endpoint(() => json({exercises:cppLabs.map(({id,title,prompt,starter,sample})=>({id,title,prompt,starter,sample}))}));

export const POST = endpoint(async (request) => {
 const data=await body(request,192*1024);
 const id=identifier(data.exerciseId),source=str(data.source,48*1024);
 if(Buffer.byteLength(source)>48*1024)throw new InputError("Исходник превышает 48 КиБ.");
 const lab=cppLabs.find((item)=>item.id===id);
 if(!lab)throw new InputError("Упражнение не найдено.",404);
 if(grading)throw new InputError("Другая проверка уже выполняется.",429);
 grading=true;
 try{
   const result=await gradeCpp([lab.sample,...lab.cases],(input)=>runCpp(source,input,"run","c++20",request.signal));
   return json(result,result.available?200:503);
 }finally{ grading=false; }
});
