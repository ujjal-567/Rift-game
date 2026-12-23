import {cpSync,mkdirSync,rmSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');cpSync('client','dist',{recursive:true});cpSync('shared','dist/shared',{recursive:true});
