const axios = require('axios');

const query = `
query {
  bounties(first: 5, filter: {isOpen: true}) {
    nodes {
      pk
      title
      valueInUsdtNow
      valueInUsdt
      url
      keywords
      bountyType
      githubOrgName
      githubRepoName
      isOpen
      currentBounty
      web3Created
    }
  }
}
`;

axios.post('https://grants-stack-indexer-v2.gitcoin.co/graphql', { query }, { timeout: 60000 })
  .then(r => { console.log('Data:', JSON.stringify(r.data, null, 2)); })
  .catch(e => console.log('Error:', e.message, e.code, e.response?.status));