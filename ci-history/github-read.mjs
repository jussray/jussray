// Bounded, read-only provider recovery. No release authority.
const origin = 'https://api.github.com';
export function createGithubRead({token, timeoutMs=15000, retryBudget=12, fetchImpl=globalThis.fetch, sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}) {
  if(typeof token!=='string'||!token.trim())throw new Error('missing_read_token');
  if(!Number.isSafeInteger(retryBudget)||retryBudget<0||retryBudget>12)throw new Error('invalid_retry_budget');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>15000)throw new Error('invalid_read_timeout');
  let remaining=retryBudget;
  return async path=>{
    if(typeof path!=='string'||!path.startsWith('/repos/')||/[\x00-\x20#\\]/.test(path))throw new Error('invalid_github_path');
    const url=new URL(path,origin);
    if(url.origin!==origin||!url.pathname.startsWith('/repos/'))throw new Error('invalid_github_path');
    for(let attempt=0;;attempt++){
      const response=await fetchImpl(url.href,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:globalThis.AbortSignal.timeout(timeoutMs)});
      if(response.ok)return response.json();
      if(response.body)await response.body.cancel();
      if(![502,503,504].includes(response.status)||attempt>=2||remaining===0)throw new Error('github_http_'+response.status);
      remaining--;await sleep(250*2**attempt);
    }
  };
}
