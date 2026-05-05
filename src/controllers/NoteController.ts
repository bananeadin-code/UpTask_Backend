import type { Request, Response } from 'express'
import Note, {INote} from '../models/Note'
import { Types } from 'mongoose'

type NoteParams = {
    noteId: Types.ObjectId
}

export class NoteController {
    static createNote = async (req: Request<{}, {}, INote>, res: Response) => {
        const { content } = req.body
        const note = new Note()
        note.content = content
        note.createdBy = req.user._id
        note.task = req.task._id

        // Guardar en la tarea por la que se envió la petición su nota
        req.task.notes.push(note._id)

        try {
            await Promise.allSettled([
                req.task.save(),
                note.save()
            ])
            res.send('Note Created Successfully')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static getTaskNotes = async (req: Request<{}, {}, INote>, res: Response) => {
        try {
            const notes = await Note.find({task: req.task._id})
            res.json(notes)
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static deleteNote = async (req: Request<NoteParams>, res: Response) => {
        const { noteId } = req.params
        const note = await Note.findById(noteId)

        if(!note) {
            const error = new Error("Note doesn't exists")
            return res.status(404).json({error: error.message})
        }
        if(note.createdBy.toString() !== req.user._id.toString()) {
            const error = new Error("Invalid action")
            return res.status(409).json({error: error.message})
        }

        req.task.notes = req.task.notes.filter( note => note.toString() !== noteId.toString())

        try {
            await Promise.allSettled([
                req.task.save(),
                note.deleteOne()
            ])
            res.send('Note deleted')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }
}