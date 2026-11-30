async function run() {
  const key = 'rzp_test_SSFQ4gpLaM0VXb';
  const secret = 'LCxS51pcOmaaQKCE5tocaJL0';
  const auth = Buffer.from(`${key}:${secret}`).toString('base64');

  console.log(`Connecting to Razorpay Test API with key: ${key}...`);

  try {
    const res = await fetch('https://api.razorpay.com/v1/payments?count=1', {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });

    console.log(`HTTP Status: ${res.status} ${res.statusText}`);
    const data = (await res.json()) as any;
    if (res.status === 200) {
      console.log('Razorpay Test Mode Authentication: SUCCESSFUL');
      console.log('Total Payments Count in Test Account:', data.count);
      console.log('Sample Payment ID:', data.items?.[0]?.id || 'No test transactions yet');
    } else {
      console.log('Razorpay Response Error:', data.error);
    }
  } catch (err: any) {
    console.log('Network / Connection Result:', err.message);
  }
}

run();
