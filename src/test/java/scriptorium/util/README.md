# util (checks)

`WindowsWordsTest` (group `windows_words`): what is said and started differently on Windows, and the names Windows refuses.

`LogTest` (group `log`): the one logger (`util/Log`): the file in `.settings/logs/`, lines for the file only, an error's stack trace, a folder it can't write.

`LogServerTest` (group `log_server`): the running server's log in `.settings/logs/`: no secrets or story text, errors with their stack trace, a log that can't be written never stops the app.
