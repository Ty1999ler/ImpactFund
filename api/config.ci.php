<?php
/* CI-ONLY config — committable (no secrets, every address is a dummy).
   The forms-smoke workflow mounts this file over api/config.php inside the
   test container. Never use it in a real deployment. */
return [
    'contact_to'   => 'contact-ci@example.invalid',

    'mail_from'    => 'ci@example.invalid',
    'mail_from_name' => 'CI Smoke Test',

    'mail_bcc'     => [],

    /* Matches the directory Dockerfile.php creates (owned www-data). */
    'submissions_dir' => '/var/www/_submissions',

    'max_file_mb'  => 10,

    /* One round, open for the whole of CI's lifetime, so CI can exercise
       apply.php (it replaces the list committed in api/_lib.php).
       forms-smoke.yml derives its closed, grace, garbage and no-key copies of
       this file with sed on the 'ci-round-closes' line and on the three
       'ci-rounds' lines, so keep all of them exactly as written. */
    'rounds' => [ // ci-rounds
        ['name' => 'CI Open Round', 'name_fr' => 'Ronde CI', 'opens' => '2020-01-01', // ci-rounds
         'closes' => '2099-12-31 23:59'], // ci-round-closes
    ], // ci-rounds
    'close_grace_minutes' => 15,

    'trust_cloudflare_header' => false,

    /* No 'test_mode' key on purpose: automatic, and localhost is not a test
       host, so CI submissions stay unmarked unless the request names one
       (forms-smoke.yml sends some with curl -H 'Host: staging.alumoimpact.ca').
       For one container forms-smoke.yml inserts test_mode true after the
       delivery_mode line below with sed, so keep that line exactly as
       written. */

    /* Archive on disk only — no email relay, no Graph calls from CI.
       (contact.php still uses PHP mail(); the workflow fakes sendmail.) */
    'delivery_mode' => 'off',

    'relay_to' => 'applications-ci@example.invalid',

    'graph' => [
        'tenant_id'     => '',
        'client_id'     => '',
        'client_secret' => '',
        'site_id'       => '',
        'list_id'       => '',
        'drive_id'      => '',
    ],

    /* Winners page (api/winners.php). CI has no SharePoint, so
       allow_without_graph lets the endpoint open anyway: submissions are
       archived and queued (DELIVERY-PENDING), and still never emailed. That
       key must exist in THIS file only; it is also what lets this block go
       without a deadline. The forms-smoke workflow seds copies of this file
       for its "after the deadline" variant (it inserts a deadline after the
       marker line below — keep that marker the only one in the file), its
       "email mode" variant (the delivery_mode line above) and its "no
       confirmation" variant (the send_confirmation line below); it fails
       loudly if any of those patterns stops matching.
       Deliberately NO closes_at key in this block: the "after the deadline"
       variant inserts the only one. (The application smoke test's seds match
       the top-level rounds lines by their // ci-round… markers, which must
       not appear anywhere else in this file.) */
    'winners' => [
        'round'       => 'CI Round',
        'root_folder' => 'Winners (CI)',
        'opens_at'    => '',
        // winners-ci-closes-at (the "after the deadline" variant inserts its deadline after this line)
        'close_grace_minutes' => 15,
        'notify_to'   => 'winners-ci@example.invalid',
        'payment_week' => '2027-02-01',   // CI checks ?state=1 hands it to the page
        /* ON here (the default is off) so CI checks the confirmation email.
           forms-smoke.yml seds this line to false for its "no confirmation"
           variant, so keep it exactly as written. */
        'send_confirmation' => true,
        'drive_id'    => '',
        'allow_without_graph' => true,
    ],

    /* Project completion page (api/completion.php). Deliberately the SMALLEST
       block: round and drive_id are left out so CI checks that they are
       inherited from the winners block above ('CI Round') and that
       root_folder — which is NOT inherited — defaults to 'Completion report'.
       allow_without_graph is never inherited, so it is written here too —
       and, as above, it is what lets this block go without a deadline. Keep
       this block free of a deadline key, of the confirmation key and of the
       marker text of the winners block: the forms-smoke seds match those by
       their text, anywhere in the file. */
    'completion' => [
        'notify_to'   => 'completion-ci@example.invalid',
        'allow_without_graph' => true,
    ],
];
