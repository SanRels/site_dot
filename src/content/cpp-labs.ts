import { challenges } from "./cpp-challenges";
export const cppLabs = [
  {
    id:"sum-pair",title:"Сумма двух целых",prompt:"Прочитай два целых числа из stdin и выведи их сумму одной строкой. Поддержи отрицательные значения. Для диапазона до 10¹² по модулю используй long long.",
    starter:"#include <iostream>\n\nint main() {\n    long long a, b;\n    if (!(std::cin >> a >> b)) return 1;\n    // Выведи сумму и перевод строки.\n}\n",
    sample:{input:"7 -3\n",output:"4\n"},
    cases:[{input:"0 0\n",output:"0\n"},{input:"-100 -18\n",output:"-118\n"},{input:"1000000000000 29\n",output:"1000000000029\n"}]
  },
  {
    id:"count-positive",title:"Посчитай положительные числа",prompt:"Первое число N (от 0 до 100) задаёт количество следующих целых чисел. Выведи число строго положительных элементов. Ноль не считается.",
    starter:"#include <iostream>\n\nint main() {\n    int n = 0;\n    if (!(std::cin >> n)) return 1;\n    // Прочитай n значений и выведи результат.\n}\n",
    sample:{input:"4\n1 0 -2 5\n",output:"2\n"},
    cases:[{input:"0\n",output:"0\n"},{input:"5\n0 -1 -4 0 1\n",output:"1\n"},{input:"4\n7 2 1 4\n",output:"4\n"}]
  },
  ...challenges
] as const;
export type CppCase = {input:string;output:string};
export type CppResult = {available:false;reason:string} | {available:true;phase:string;stdout:string;stderr:string;exitCode:number|null;timedOut:boolean;outputLimited:boolean};
export const gradeCpp = async (fixtures:readonly CppCase[], run:(input:string)=>Promise<CppResult>) => {
 let passedTests=0;
 const totalTests=fixtures.length;
 const clean=(text:string)=>text.replace(/\r\n/g,"\n").trimEnd();
 for(const test of fixtures){
    const r=await run(test.input);
    if(!r.available) return {available:false as const,error:r.reason};
    const kind=r.timedOut?"timeout":r.outputLimited?"output-limit":r.phase==="compile"&&r.exitCode!==0?"compile":r.exitCode!==0?"runtime":clean(r.stdout)!==clean(test.output)?"wrong-answer":null;
    if(kind)return {available:true as const,passed:false,passedTests,totalTests,failed:{kind,...(kind==="compile"?{diagnostic:r.stderr.slice(0,2000)}:{})}};
    passedTests++;
 }
 return {available:true as const,passed:true,passedTests,totalTests};
};
