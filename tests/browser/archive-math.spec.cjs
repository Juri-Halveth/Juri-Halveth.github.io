'use strict';
const {test,expect}=require('@playwright/test');

const archive='/modelle/material-20261117/modules/spracharchiv/';
const pages=['forschung.html','Realitaet_Schichten_Modell.html','Realitaet_Strudel_Modell.html','Realitaet_Strudel_3D.html'];

test('archive correction is readable without JavaScript and follows DE/EN/RU switching',async({browser})=>{
 const withoutScript=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
 const withScript=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 try{
  for(const file of pages){
   const staticPage=await withoutScript.newPage();
   await staticPage.goto(archive+file);
   const staticNote=staticPage.locator('.hv-math-correction');
   await expect(staticNote).toBeVisible();
   await expect(staticNote.locator('strong')).toHaveText('Korrektur: 0,999… = 1');
   await expect(staticNote).toContainText('0 < ε < 1');
   await expect(staticNote.locator('a[href*="/blob/"]')).toHaveAttribute('href',new RegExp('/blob/28234b75043349814b86fb0591bb6bfc3f842183/.*/'+file+'$'));
   await staticPage.close();

   const page=await withScript.newPage();
   await page.addInitScript(()=>{requestAnimationFrame=()=>0;});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(archive+file);
   const note=page.locator('.hv-math-correction');
   await expect(note).toHaveCount(1);
   await expect(note).toBeVisible();
   await page.locator('#raz-langbar [data-lang="en"]').click();
   await expect(note.locator('strong')).toHaveText('Correction: 0.999… = 1');
   await page.locator('#raz-langbar [data-lang="ru"]').click();
   await expect(note.locator('strong')).toHaveText('Исправление: 0,999… = 1');
   await page.locator('#raz-langbar [data-lang="de"]').click();
   await expect(note.locator('strong')).toHaveText('Korrektur: 0,999… = 1');
   expect(errors).toEqual([]);
   await page.close();
  }
 }finally{await withoutScript.close();await withScript.close();}
});
